// Writes the data of AbiSax 1.x into this app, through the backup restore:
// same validation, one transaction, old data stays if anything fails.

import { ANALYTICS_EVENTS, track } from "@services/analytics/appEvents";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  restoreBackup,
} from "@services/backup/backupService";
import { getDatabase, getSchemaVersion } from "@services/database";
import { useLegacyImport } from "@stores/legacyImportStore";

import { legacyToTables } from "./abisaxImport";

/** Replaces all data; the profile then still has an open onboarding. */
export async function takeOverLegacy(abiturYear: number): Promise<void> {
  const { found, setAnswer } = useLegacyImport.getState();
  if (!found) return;
  const now = new Date().toISOString();
  await restoreBackup(
    {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: now,
      schemaVersion: await getSchemaVersion(getDatabase()),
      app: { version: null },
      data: legacyToTables(found.rows, abiturYear, now),
    },
    { track: false },
  );
  setAnswer("imported");
  track(ANALYTICS_EVENTS.abisaxImported, {
    subject_count: found.summary.subjects,
    grade_count: found.summary.grades,
  });
}
