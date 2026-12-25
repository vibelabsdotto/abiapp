// Finds and reads the database AbiSax 1.x left on this device. The app kept
// its bundle id, so the file survives the update. It is only ever read:
// SQLite opens a copy in the cache, the original stays as it was until
// "Alle Daten löschen". The account table (e-mail, password) is not read.

import { Directory, File, Paths } from "expo-file-system";
import * as SQLite from "expo-sqlite";
import { Platform } from "react-native";

import {
  fromFirstVersion,
  summarizeLegacy,
  type FirstVersionRows,
  type LegacyRows,
} from "./abisaxImport";

const SUFFIXES = ["", "-wal", "-shm"];

interface LegacyFile {
  directory: Directory;
  name: string;
}

/**
 * Every database of the old app, the current one first. 1.1 kept 002 in
 * .NET `AppDataDirectory` (files/ on Android, Library/ on iOS). 1.0.x wrote
 * 001, on iOS into Documents/ (looked for in both). 1.1 emptied 001 only
 * after a registration, so it can still hold the grades next to an empty 002.
 */
const legacyFiles = (): LegacyFile[] => {
  const current = "AbiSaxData002.db3";
  const first = "AbiSaxData001.db3";
  if (Platform.OS !== "ios") {
    return [current, first].map((name) => ({
      directory: Paths.document,
      name,
    }));
  }
  const library = new Directory(Paths.document.parentDirectory, "Library");
  return [
    { directory: library, name: current },
    { directory: Paths.document, name: first },
    { directory: library, name: first },
  ];
};

const exists = ({ directory, name }: LegacyFile): boolean =>
  new File(directory, name).exists;

/** SQLite takes a plain path, expo-file-system hands out file:// URIs. */
const pathOf = (directory: Directory): string =>
  decodeURIComponent(directory.uri.replace(/^file:\/\//, ""));

/** The rows of one database of the old app, read from a copy. */
async function readFile({ directory, name }: LegacyFile): Promise<LegacyRows> {
  const copy = new Directory(Paths.cache, "abisax-import");
  if (copy.exists) copy.delete();
  copy.create({ intermediates: true });
  try {
    for (const suffix of SUFFIXES) {
      const file = new File(directory, name + suffix);
      if (file.exists) await file.copy(new File(copy, name + suffix));
    }
    const db = await SQLite.openDatabaseAsync(
      name,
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
      const firstVersion: FirstVersionRows = {
        subjects: await read("HjFach", "Id, Name, Halbjahr, Endnote, IsLK"),
        grades: await read("HJNote", "FachId, Note, Typ"),
        exams: await read(
          "PrFach",
          'PrNummer, Name, NoteSchriftlich, "NoteMündlich" AS NoteMuendlich, "NachNoteMündlich" AS NachNoteMuendlich',
        ),
      };
      if (firstVersion.subjects.length > 0) {
        return fromFirstVersion(firstVersion);
      }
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

/** The rows of the newest database that holds something, else null. */
export async function readLegacyRows(): Promise<LegacyRows | null> {
  for (const file of legacyFiles().filter(exists)) {
    const rows = await readFile(file);
    if (summarizeLegacy(rows)) return rows;
  }
  return null;
}

/** Part of "Alle Daten löschen": the old app's grades and account go too. */
export function deleteLegacyDatabase(): void {
  for (const { directory, name } of legacyFiles()) {
    for (const suffix of SUFFIXES) {
      const file = new File(directory, name + suffix);
      if (file.exists) file.delete();
    }
  }
}
