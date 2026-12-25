// Transport of the product analytics: every event goes to OpenPanel
// (./openpanel) and to Firebase Analytics (GA4, modular API). Firebase calls
// are no-ops when its service files were absent at prebuild time; the module
// is then never loaded. The opt-out in the settings stops both.

import { isFirebaseConfigured } from "@constants/config";

import { withOpenPanel } from "./openpanel";

type AnalyticsValue = string | number | boolean | null | undefined;
type AnalyticsParams = Record<string, AnalyticsValue>;

let isInitialized = false;

const firebaseAnalytics = async () => {
  const mod = await import("@react-native-firebase/analytics");
  return { mod, instance: mod.getAnalytics() };
};

function sanitizeParams(
  params?: AnalyticsParams,
): Record<string, string | number | boolean> {
  const sanitized: Record<string, string | number | boolean> = {};
  if (!params) return sanitized;
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined) sanitized[key] = value;
  }
  return sanitized;
}

async function runSafely(
  action: (firebase: Awaited<ReturnType<typeof firebaseAnalytics>>) => unknown,
): Promise<void> {
  if (!isFirebaseConfigured) return;
  try {
    await action(await firebaseAnalytics());
  } catch (error) {
    if (__DEV__) console.warn("[Analytics] call failed", error);
  }
}

/** "Nutzungsstatistik" in the settings; on until the student turns it off. */
export const isAnalyticsEnabled = (): boolean =>
  !withOpenPanel((client) => client.isOptedOut());

/** Turns the recording on this device on or off, for both services. */
export async function setAnalyticsEnabled(enabled: boolean): Promise<void> {
  withOpenPanel((client) => (enabled ? client.optIn() : client.optOut()));
  await runSafely(({ mod, instance }) =>
    mod.setAnalyticsCollectionEnabled(instance, enabled),
  );
}

/** After "Alle Daten löschen": what follows belongs to a new random id. */
export async function resetAnalyticsId(): Promise<void> {
  withOpenPanel((client) => client.resetId());
  await runSafely(({ mod, instance }) => mod.resetAnalyticsData(instance));
}

export async function initializeAnalytics(): Promise<void> {
  if (isInitialized) return;
  const enabled = isAnalyticsEnabled();
  await runSafely(async ({ mod, instance }) => {
    await mod.setAnalyticsCollectionEnabled(instance, enabled);
    isInitialized = true;
  });
}

/** Custom event; app code goes through appEvents.track. */
export async function trackEvent(
  eventName: string,
  params?: AnalyticsParams,
): Promise<void> {
  const sanitized = sanitizeParams(params);
  withOpenPanel((client) => client.capture(eventName, sanitized));
  await initializeAnalytics();
  await runSafely(({ mod, instance }) =>
    mod.logEvent(instance, eventName, sanitized),
  );
}

export async function setUserProperties(
  properties: Record<string, string>,
): Promise<void> {
  withOpenPanel((client) => client.setProfile(properties));
  await initializeAnalytics();
  await runSafely(({ mod, instance }) =>
    mod.setUserProperties(instance, properties),
  );
}

/** Route pattern as a readable path: no tab group, "onboarding" stays. */
const openPanelPath = (path: string): string =>
  path.replace("/(tabs)", "").replace("(onboarding)", "onboarding") || "/";

/** screen_view; app code goes through appEvents.trackScreen. */
export async function trackScreenView(
  screenName: string,
  path: string,
): Promise<void> {
  withOpenPanel((client) => client.screen(openPanelPath(path)));
  await initializeAnalytics();
  await runSafely(({ mod, instance }) =>
    mod.logEvent(instance, "screen_view", {
      screen_name: screenName,
      screen_class: path,
    }),
  );
}
