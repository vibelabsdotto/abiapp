import { describe, expect, it } from "vitest";

import { evaluate, getRulesetSummary, validateSetup } from "@domain/index";
import type { EngineInput } from "@domain/model";
import { validateBackup } from "@services/backup/backupValidation";
import type { TableRows } from "@services/database";
import {
  toCourseRecord,
  toExamResultRecord,
  toSubjectRecord,
} from "@services/database/rows";

import {
  fromFirstVersion,
  guessAbiturYear,
  legacyToTables,
  summarizeLegacy,
  type LegacyGradeRow,
  type LegacyRows,
  type LegacySubjectRow,
} from "./abisaxImport";

const NOW = "2026-12-25T00:00:00.000Z";
/** .NET seconds of a calendar day. */
const day = (iso: string) => Date.parse(iso) / 1000 + 62_135_596_800;

const subject = (
  Name: string,
  extra: Partial<LegacySubjectRow> = {},
): LegacySubjectRow[] =>
  [1, 2, 3, 4].map((Semester) => ({
    Name,
    Semester,
    FinalGrade: null,
    Goal: null,
    IsAdvancedCourse: 0,
    ...extra,
  }));

const grade = (
  SubjectName: string,
  Semester: number,
  Grade: number | null,
  extra: Partial<LegacyGradeRow> = {},
): LegacyGradeRow => ({
  SubjectName,
  Semester,
  Grade,
  Type: 1,
  UpdatedSeconds: day("2026-11-20"),
  DeletedAt: null,
  ...extra,
});

const rows = (extra: Partial<LegacyRows> = {}): LegacyRows => ({
  subjects: [],
  grades: [],
  exams: [],
  goals: [],
  ...extra,
});

const exam = (SubjectNumber: number, Name: string | null, extra = {}) => ({
  SubjectNumber,
  Name,
  WrittenGrade: null,
  OralGrade: null,
  AdditionalOralGrade: null,
  DeletedAt: 0,
  ...extra,
});

/** Every subject the old app offered, spelled as it stored them. */
const LEGACY_NAMES = {
  Mathe: "ma",
  Deutsch: "de",
  Englisch: "en",
  Physik: "ph",
  "G/R/W": "grw",
  Chemie: "ch",
  Ethik: "eth",
  Religion: "rel_ev",
  Astronomie: "astro",
  Informatik: "inf",
  Biologie: "bio",
  Geografie: "geo",
  Sport: "sp",
  Musik: "mu",
  Kunst: "ku",
  Philosophie: "phil",
  Geschichte: "ge",
  Französich: "fr",
  Russisch: "ru",
  Latein: "la",
  Sorbisch: null,
  Spanisch: "es",
} as const;

const issuesOf = (data: TableRows) =>
  validateBackup(
    { format: "abiapp-backup", version: 1, exportedAt: NOW, data },
    {
      format: "abiapp-backup",
      version: 1,
      ruleset: (id) => {
        const summary = getRulesetSummary(id);
        return {
          state: summary.state,
          halfYearCount: summary.halfYears.length,
        };
      },
    },
  );

const find = (data: TableRows, name: string) => {
  const row = data.subjects.find((item) => item.name === name);
  if (!row) throw new Error(`missing ${name}`);
  return {
    row,
    courses: data.courses.filter((item) => item.subject_id === row.id),
    grades: data.grades.filter((item) => item.subject_id === row.id),
  };
};

describe("legacyToTables", () => {
  it("ordnet jedes Fach der alten App zu und besteht die Backup-Prüfung", () => {
    const data = legacyToTables(
      rows({
        subjects: Object.keys(LEGACY_NAMES).flatMap((name) => subject(name)),
      }),
      2028,
      NOW,
    );
    expect(data.subjects.map((item) => item.catalog_key)).toEqual(
      Object.values(LEGACY_NAMES),
    );
    expect(find(data, "Religion").row.short_name).toBe("Rel");
    const sorbisch = find(data, "Sorbisch").row;
    expect(sorbisch.field).toBe("language");
    expect(JSON.parse(sorbisch.tags)).toContain("continued_foreign_language");
    expect(data.courses).toHaveLength(22 * 4);
    expect(issuesOf(data)).toEqual({ errors: [], warnings: [] });
  });

  it("übernimmt Noten, Halbjahresnoten, Ziele, LK und Prüfungen", () => {
    const math = subject("Mathe", { IsAdvancedCourse: 1 });
    math[0]!.FinalGrade = 11;
    math[1]!.Goal = 12;
    const data = legacyToTables(
      rows({
        subjects: [...subject("Kunst"), ...math, ...subject("Ethik")],
        grades: [
          grade("Mathe", 1, 10),
          grade("Mathe", 1, 14, { Type: 2 }),
          grade("Mathe", 1, 3, { DeletedAt: 1 }),
          grade("Mathe", 1, null),
          grade("Kunst", 2, 0, { UpdatedSeconds: 0 }),
          grade("Kunst", 2, 9, { Type: 6 }),
        ],
        exams: [
          exam(1, "Mathe", { WrittenGrade: 11, AdditionalOralGrade: 13 }),
          exam(4, "Ethik", { OralGrade: 8 }),
          exam(3, null),
          exam(5, "Kunst", { OralGrade: 0 }),
        ],
        goals: [
          { SubjectName: "Kunst", Semester: 3, GoalGrade: 13, DeletedAt: null },
          { SubjectName: "Mathe", Semester: 2, GoalGrade: 9, DeletedAt: null },
        ],
      }),
      2028,
      NOW,
    );
    expect(data.profile[0]).toMatchObject({
      state: "SN",
      ruleset_id: "SN-2027",
      abitur_year: 2028,
      onboarding_completed_at: null,
    });
    // Leistungskurs first.
    expect(data.subjects.map((item) => item.name)).toEqual([
      "Mathematik",
      "Kunst",
      "Ethik",
    ]);
    const mathe = find(data, "Mathematik");
    expect(mathe.row).toMatchObject({ level: "elevated", exam_slot: "P1" });
    expect(mathe.courses.map((item) => item.official_points)).toEqual([
      11,
      null,
      null,
      null,
    ]);
    expect(mathe.courses[1]!.target_points).toBe(12);
    expect(
      mathe.grades.map((item) => [item.kind, item.points, item.date]),
    ).toEqual([
      ["other", 10, "2026-11-20"],
      ["exam", 14, "2026-11-20"],
    ]);
    const kunst = find(data, "Kunst");
    expect(kunst.row.exam_slot).toBe("P5");
    expect(kunst.courses[1]!.official_points).toBe(9);
    expect(kunst.courses[2]!.target_points).toBe(13);
    // 0 points is a grade, an unset date is none.
    expect(kunst.grades.map((item) => [item.points, item.date])).toEqual([
      [0, null],
    ]);
    expect(data.exam_results).toEqual([
      { slot: "P1", main_points: 11, oral_points: 13, updated_at: NOW },
      { slot: "P4", main_points: 8, oral_points: null, updated_at: NOW },
      { slot: "P5", main_points: 0, oral_points: null, updated_at: NOW },
    ]);
    expect(issuesOf(data).errors).toEqual([]);
  });

  it("legt doppelte Fachzeilen zusammen und verliert keine Note ohne Fach", () => {
    const data = legacyToTables(
      rows({
        subjects: [
          ...subject("Physik"),
          ...subject("Physik", { FinalGrade: 7 }),
        ],
        grades: [
          grade("Töpfern", 4, 15),
          grade("", 1, 5),
          grade("Physik", 5, 5),
        ],
        exams: [exam(1, "Physik"), exam(1, "Töpfern"), exam(2, "Physik")],
      }),
      2027,
      NOW,
    );
    expect(data.subjects.map((item) => item.name)).toEqual([
      "Physik",
      "Töpfern",
    ]);
    expect(
      find(data, "Physik").courses.map((item) => item.official_points),
    ).toEqual([7, 7, 7, 7]);
    expect(data.grades).toHaveLength(1);
    expect(data.subjects.map((item) => item.exam_slot)).toEqual(["P1", null]);
    expect(issuesOf(data).errors).toEqual([]);
  });

  it("rechnet mit einer normalen Fächerwahl ohne Fehler", () => {
    const names = Object.keys(LEGACY_NAMES).filter(
      (name) => !["Religion", "Musik", "Sorbisch"].includes(name),
    );
    const data = legacyToTables(
      rows({
        subjects: names.flatMap((name) =>
          subject(name, {
            FinalGrade: 10,
            IsAdvancedCourse: name === "Mathe" || name === "Physik" ? 1 : 0,
          }),
        ),
        exams: ["Mathe", "Physik", "Deutsch", "Geschichte", "Englisch"].map(
          (name, index) =>
            exam(index + 1, name, { WrittenGrade: 10, OralGrade: 10 }),
        ),
      }),
      2027,
      NOW,
    );
    const input: EngineInput = {
      rulesetId: data.profile[0]!.ruleset_id,
      examVariantId: data.profile[0]!.exam_variant_id,
      subjects: data.subjects.map(toSubjectRecord),
      courses: data.courses.map((item) => ({
        ...toCourseRecord(item),
        grades: [],
      })),
      exams: data.exam_results.map(toExamResultRecord),
      extras: {},
    };
    expect(
      validateSetup(input).filter((issue) => issue.severity === "error"),
    ).toEqual([]);
    // 10 points everywhere: 400 + 200 of 900 points.
    expect(evaluate(input).total).toMatchObject({
      points: 600,
      gradeTenths: 23,
      passed: true,
    });
  });
});

describe("guessAbiturYear", () => {
  const at = (entries: [semester: number, date: string][]) =>
    guessAbiturYear(
      rows({
        grades: entries.map(([semester, date]) =>
          grade("Mathe", semester, 10, { UpdatedSeconds: day(date) }),
        ),
      }),
    );

  it("leitet das Jahr aus Halbjahr und Datum ab", () => {
    expect(at([[1, "2026-11-20"]])).toBe(2028);
    expect(at([[2, "2027-03-02"]])).toBe(2028);
    expect(at([[3, "2026-09-30"]])).toBe(2027);
    expect(at([[4, "2027-03-02"]])).toBe(2027);
  });

  it("nimmt das jüngste Halbjahr und die Mitte, nicht einen Nachtrag", () => {
    expect(
      at([
        [1, "2026-10-01"],
        [3, "2026-10-02"],
        [3, "2026-11-02"],
        [3, "2027-09-02"],
      ]),
    ).toBe(2027);
  });

  it("rät nicht ohne Datum", () => {
    expect(guessAbiturYear(rows())).toBeNull();
    expect(
      guessAbiturYear(
        rows({ grades: [grade("Mathe", 1, 5, { UpdatedSeconds: null })] }),
      ),
    ).toBeNull();
  });
});

describe("summarizeLegacy", () => {
  it("zählt Fächer, Noten und Halbjahresnoten", () => {
    expect(
      summarizeLegacy(
        rows({
          subjects: [
            ...subject("Mathe", { FinalGrade: 9 }),
            ...subject("Deutsch"),
          ],
          grades: [
            grade("Mathe", 1, 10),
            grade("Mathe", 1, 10, { DeletedAt: 5 }),
            grade("Mathe", 1, 10, { Type: 5 }),
          ],
        }),
      ),
    ).toEqual({ subjects: 2, grades: 1, results: 4, abiturYear: 2028 });
  });

  it("bietet eine leere alte App nicht an", () => {
    expect(summarizeLegacy(rows())).toBeNull();
  });
});

describe("fromFirstVersion", () => {
  const first = (Id: number, Name: string, Halbjahr: number, extra = {}) => ({
    Id,
    Name,
    Halbjahr,
    Endnote: null,
    IsLK: 0,
    ...extra,
  });
  const old = fromFirstVersion({
    subjects: [
      first(1, "Mathe", 1, { IsLK: 1, Endnote: 11 }),
      first(2, "Mathe", 2, { IsLK: 1 }),
      first(3, "Französich", 1),
    ],
    grades: [
      { FachId: 1, Note: 12, Typ: 1 },
      { FachId: 2, Note: 9, Typ: 2 },
      { FachId: 3, Note: 0, Typ: 1 },
      // Exam grade (written): FachId counts in PrFach, not in HjFach.
      { FachId: 1, Note: 14, Typ: 3 },
      { FachId: 99, Note: 5, Typ: 1 },
    ],
    exams: [
      {
        PrNummer: 1,
        Name: "Mathe",
        NoteSchriftlich: 13,
        NoteMuendlich: null,
        NachNoteMuendlich: 10,
      },
      {
        PrNummer: 2,
        Name: null,
        NoteSchriftlich: null,
        NoteMuendlich: null,
        NachNoteMuendlich: null,
      },
    ],
  });

  it("übernimmt Fächer, Noten und Prüfungen aus AbiSax 1.0", () => {
    const data = legacyToTables(old, 2027, NOW);
    expect(issuesOf(data)).toEqual({ errors: [], warnings: [] });
    const math = find(data, "Mathematik");
    expect(math.row).toMatchObject({ level: "elevated", exam_slot: "P1" });
    expect(math.courses[0]?.official_points).toBe(11);
    expect(
      math.grades.map((item) => [item.half_year, item.kind, item.points]),
    ).toEqual([
      [0, "other", 12],
      [1, "exam", 9],
    ]);
    expect(find(data, "Französisch").grades).toHaveLength(1);
    expect(data.exam_results).toMatchObject([
      { slot: "P1", main_points: 13, oral_points: 10 },
    ]);
  });

  it("bietet sie an, das Abiturjahr bleibt offen", () => {
    expect(summarizeLegacy(old)).toEqual({
      subjects: 2,
      grades: 3,
      results: 1,
      abiturYear: null,
    });
  });
});
