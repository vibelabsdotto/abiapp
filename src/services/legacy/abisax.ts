// AbiSax 1.x, the app AbiApp 2.0 updates in place. Its bundle id is the
// same, so its database is still on the device after the update. The grades
// are not taken over (decided 2026-12-25): the file is never opened, it only
// tells that this student comes from AbiSax and gets the notice once
// (components/onboarding/AbiSaxNotice).

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const NOTICE_KEY = "abiapp.abisaxNotice.seen";
const DATABASES = ["AbiSaxData002.db3", "AbiSaxData001.db3"];
const SUFFIXES = ["", "-wal", "-shm"];

/**
 * .NET `AppDataDirectory`: files/ on Android, Library/ on iOS. 1.0.x wrote
 * its database into Documents/ on iOS, so both are looked at.
 */
const directories = (): Directory[] =>
  Platform.OS === "ios"
    ? [new Directory(Paths.document.parentDirectory, "Library"), Paths.document]
    : [Paths.document];

/** True when AbiSax 1.x was installed here before. Never throws. */
export function hasAbiSaxData(): boolean {
  try {
    return directories().some((directory) =>
      DATABASES.some((name) => new File(directory, name).exists),
    );
  } catch {
    return false;
  }
}

/** Part of "Alle Daten löschen": the old grades go as well. */
export function deleteAbiSaxData(): void {
  for (const directory of directories()) {
    for (const name of DATABASES) {
      for (const suffix of SUFFIXES) {
        const file = new File(directory, name + suffix);
        if (file.exists) file.delete();
      }
    }
  }
}

let noticePending = false;

/** Read once before the first screen renders (AppProvider). */
export async function loadAbiSaxNotice(): Promise<void> {
  noticePending =
    hasAbiSaxData() && (await AsyncStorage.getItem(NOTICE_KEY)) === null;
}

export const isAbiSaxNoticePending = (): boolean => noticePending;

/** Continued past the notice: it never comes back on this device. */
export function markAbiSaxNoticeSeen(): void {
  noticePending = false;
  void AsyncStorage.setItem(NOTICE_KEY, "1").catch(() => undefined);
}
