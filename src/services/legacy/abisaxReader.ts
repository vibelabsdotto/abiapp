// Finds and reads the database AbiSax 1.x left on this device. The app kept
// its bundle id, so the file survives the update. It is only ever read:
// SQLite opens a copy in the cache, the original stays as it was until
// "Alle Daten löschen". The account table (e-mail, password) is not read.

import { Directory, File, Paths } from "expo-file-system";
import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

import type { LegacyRows } from "./abisaxImport";

const FILE_NAME = "AbiSaxData002.db3";
/** Every database of the old app, 001 from its very first version. */
const ALL_FILES = ["AbiSaxData001.db3", FILE_NAME];
const SUFFIXES = ["", "-wal", "-shm"];

/** .NET `FileSystem.AppDataDirectory`: files/ on Android, Library/ on iOS. */
const legacyDirectory = (): Directory =>
  Platform.OS === "ios"
    ? new Directory(Paths.document.parentDirectory, "Library")
    : Paths.document;

/** Cheap check for the first frame of the welcome page. */
export function hasLegacyDatabase(): boolean {
  try {
    return new File(legacyDirectory(), FILE_NAME).exists;
  } catch {
    return false;
  }
}

/** SQLite takes a plain path, expo-file-system hands out file:// URIs. */
const pathOf = (directory: Directory): string =>
  decodeURIComponent(directory.uri.replace(/^file:\/\//, ""));

/** All rows worth importing; null without a database of the old app. */
export async function readLegacyRows(): Promise<LegacyRows | null> {
  if (!hasLegacyDatabase()) return null;
  const copy = new Directory(Paths.cache, "abisax-import");
  if (copy.exists) copy.delete();
  copy.create({ intermediates: true });
  try {
    for (const suffix of SUFFIXES) {
      const file = new File(legacyDirectory(), FILE_NAME + suffix);
      if (file.exists) await file.copy(new File(copy, FILE_NAME + suffix));
    }
    const db = await SQLite.openDatabaseAsync(
      FILE_NAME,
      { useNewConnection: true },
      pathOf(copy),
    );
    try {
      const tables = new Set(
        (
          await db.getAllAsync<{ name: string }>(
            "SELECT name FROM sqlite_master WHERE type = 'table'",
          )
        ).map((row) => row.name),
      );
      const read = <Row>(table: string, columns: string): Promise<Row[]> =>
        tables.has(table)
          ? db.getAllAsync<Row>(`SELECT ${columns} FROM ${table} ORDER BY Id`)
          : Promise.resolve([]);
      return {
        subjects: await read(
          "BlockOneSubjectModel",
          "Name, Semester, FinalGrade, Goal, IsAdvancedCourse",
        ),
        // .NET ticks exceed the safe integers of JavaScript.
        grades: await read(
          "GradeModel",
          "Grade, Type, Semester, SubjectName, UpdatedAt / 10000000 AS UpdatedSeconds, COALESCE(DeletedAt, 0) > 0 AS DeletedAt",
        ),
        exams: await read(
          "BlockTwoSubjectModel",
          "SubjectNumber, IsPicked, Name, WrittenGrade, OralGrade, AdditionalOralGrade, COALESCE(DeletedAt, 0) > 0 AS DeletedAt",
        ),
        goals: await read(
          "SubjectGoalModel",
          "SubjectName, Semester, GoalGrade, COALESCE(DeletedAt, 0) > 0 AS DeletedAt",
        ),
      };
    } finally {
      await db.closeAsync();
    }
  } finally {
    copy.delete();
  }
}

/** Part of "Alle Daten löschen": the old app's grades and account go too. */
export function deleteLegacyDatabase(): void {
  for (const name of ALL_FILES) {
    for (const suffix of SUFFIXES) {
      const file = new File(legacyDirectory(), name + suffix);
      if (file.exists) file.delete();
    }
  }
}
