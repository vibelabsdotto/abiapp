// OpenPanel client (self-hosted, https://openpanel.vibelabs.to), next to
// Firebase behind analyticsService. It ships no secret: the client id is
// public (ingestion only) and the project accepts events by origin. Without
// a client id nothing is recorded or sent.
//
// Every event goes into a small SQLite outbox first and is deleted only once
// the server confirmed it, so events survive offline use and a killed app.
// The random id and the opt-out ("Nutzungsstatistik" in the settings, it
// covers Firebase too) live in the same file and are read synchronously:
// nothing is sent before the choice is known. The file sits outside
// files/SQLite, so Android's Auto Backup never copies the id to a second
// phone (plugins/withAndroidBackupRules.js).

import { AppState, Platform } from "react-native";
import * as Application from "expo-application";
import * as Device from "expo-device";
import { Directory, Paths } from "expo-file-system";
import { getCalendars, getLocales } from "expo-localization";
import { openDatabaseSync } from "expo-sqlite";

import {
  OPENPANEL_API_URL,
  OPENPANEL_CLIENT_ID,
  OPENPANEL_ORIGIN,
} from "@constants/config";
import { hasAbiSaxData } from "@services/legacy/abisax";
import { createId } from "@utils/id";

type Properties = Record<string, string | number | boolean | null>;

const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 30_000;
const MAX_QUEUED_EVENTS = 5000;

const appVersion = Application.nativeApplicationVersion ?? "unknown";
const appBuild = Application.nativeBuildVersion ?? "unknown";
const model =
  (Platform.OS === "ios" ? Device.modelId : Device.modelName) ?? "unknown";

const deviceProperties = (): Properties => ({
  app_version: appVersion,
  app_build: appBuild,
  device_model: model,
  is_emulator: !Device.isDevice,
  locale: getLocales()[0]?.languageTag ?? null,
  timezone: getCalendars()[0]?.timeZone ?? null,
});

const requestHeaders = (clientId: string): Record<string, string> => ({
  "content-type": "application/json",
  "openpanel-client-id": clientId,
  Origin: OPENPANEL_ORIGIN,
  // OpenPanel reads system, version and device from the user agent. Header
  // values must be ASCII; model names may not be.
  "User-Agent": (Platform.OS === "ios"
    ? `AbiApp/${appVersion} (${
        Device.deviceType === Device.DeviceType.TABLET ? "iPad" : "iPhone"
      }; iOS ${Device.osVersion}; ${model})`
    : `AbiApp/${appVersion} (Linux; Android ${Device.osVersion}; ${model})`
  ).replace(/[^\x20-\x7e]/g, ""),
});

function createClient(clientId: string | undefined) {
  const directory = new Directory(Paths.document, "analytics");
  if (!directory.exists) directory.create({ intermediates: true });
  const db = openDatabaseSync(
    "analytics.db",
    {},
    decodeURIComponent(directory.uri.replace(/^file:\/\//, "")),
  );
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL);
  `);
  const read = (key: string): string | null =>
    db.getFirstSync<{ value: string }>(
      "SELECT value FROM state WHERE key = ?",
      [key],
    )?.value ?? null;
  const write = (key: string, value: string): void => {
    db.runSync("INSERT OR REPLACE INTO state (key, value) VALUES (?, ?)", [
      key,
      value,
    ]);
  };
  const newId = (): string => {
    const next = createId();
    write("id", next);
    return next;
  };

  const headers = requestHeaders(clientId ?? "");
  const device = deviceProperties();
  let id = read("id") ?? newId();
  let optedOut = read("opted_out") === "1";
  let path: string | null = null;
  let draining: Promise<void> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  if (optedOut) {
    db.runSync("DELETE FROM outbox");
  } else {
    db.runSync(
      "DELETE FROM outbox WHERE id <= (SELECT MAX(id) FROM outbox) - ?",
      [MAX_QUEUED_EVENTS],
    );
  }

  const send = async (body: string): Promise<boolean> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${OPENPANEL_API_URL}/track`, {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });
      // 400: the server will never take this event, it must not block the rest.
      return response.ok || response.status === 400;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  /** One request at a time, oldest first, so events arrive in order. */
  const drain = async (): Promise<void> => {
    for (;;) {
      const item = db.getFirstSync<{ id: number; body: string }>(
        "SELECT id, body FROM outbox ORDER BY id LIMIT 1",
      );
      if (!item) return;
      if (!(await send(item.body))) {
        retryTimer = setTimeout(() => void flush(), RETRY_DELAY_MS);
        return;
      }
      db.runSync("DELETE FROM outbox WHERE id = ?", [item.id]);
    }
  };

  /** Resolves when the outbox is empty or a request has failed. */
  const flush = (): Promise<void> => {
    clearTimeout(retryTimer);
    draining ??= drain()
      .catch(() => undefined)
      .finally(() => {
        draining = null;
      });
    return draining;
  };

  const enqueue = (type: "track" | "identify", payload: object): void => {
    if (!clientId || optedOut) return;
    db.runSync("INSERT INTO outbox (body) VALUES (?)", [
      JSON.stringify({ type, payload }),
    ]);
    void flush();
  };

  const capture = (name: string, properties?: Properties): void =>
    enqueue("track", {
      name,
      profileId: id,
      properties: {
        ...device,
        ...properties,
        __deviceId: id,
        __path: path,
        __version: appVersion,
        __buildNumber: appBuild,
        __timestamp: new Date().toISOString(),
      },
    });

  /** The server merges these into the stored profile. */
  const setProfile = (properties: Properties): void =>
    enqueue("identify", { profileId: id, properties });

  return {
    capture,
    setProfile,
    screen: (route: string): void => {
      path = route;
      capture("screen_view");
    },
    isOptedOut: (): boolean => optedOut,
    optIn: (): void => {
      optedOut = false;
      write("opted_out", "0");
      setProfile(device);
      capture("analytics_opted_in");
    },
    optOut: (): void => {
      // Recorded before the switch, so the opt-out rate stays measurable.
      capture("analytics_opted_out");
      optedOut = true;
      write("opted_out", "1");
      // What was recorded before the switch gets one last delivery attempt.
      void flush().then(() => {
        if (optedOut) db.runSync("DELETE FROM outbox");
      });
    },
    /** A new random id; events already queued keep the old one. */
    resetId: (): void => {
      id = newId();
      setProfile(device);
    },
    /** Install, update, open and close of the app. */
    startLifecycle: (): void => {
      setProfile(device);
      const previousBuild = read("build");
      if (previousBuild === null) {
        capture("app_installed", { from_abisax: hasAbiSaxData() });
      } else if (previousBuild !== appBuild) {
        capture("app_updated", { previous_build: previousBuild });
      }
      if (previousBuild !== appBuild) write("build", appBuild);

      let coldStart = true;
      let inForeground = false;
      const onChange = (state: typeof AppState.currentState): void => {
        try {
          if (state === "background") {
            if (inForeground) capture("app_backgrounded");
            inForeground = false;
          } else if (state === "active" && !inForeground) {
            capture("app_opened", { cold_start: coldStart });
            coldStart = false;
            inForeground = true;
          }
        } catch {
          // Analytics never breaks the app.
        }
      };
      onChange(AppState.currentState);
      AppState.addEventListener("change", onChange);
    },
  };
}

type OpenPanelClient = ReturnType<typeof createClient>;

/** undefined = not opened yet, null = its database could not be opened. */
let client: OpenPanelClient | null | undefined;

/**
 * Runs `action` on the client, opened on first use. Without its database the
 * app runs without OpenPanel; errors never reach the caller.
 */
export function withOpenPanel<T>(
  action: (client: OpenPanelClient) => T,
): T | undefined {
  try {
    if (client === undefined) {
      client = null;
      client = createClient(OPENPANEL_CLIENT_ID);
      client.startLifecycle();
    }
    return client ? action(client) : undefined;
  } catch (error) {
    if (__DEV__) console.warn("[OpenPanel] call failed", error);
    return undefined;
  }
}
