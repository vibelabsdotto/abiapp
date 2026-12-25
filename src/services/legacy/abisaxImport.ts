// AbiSax 1.x → AbiApp: turns the rows of the old app's database into a
// backup, so the take-over runs through the same validation and the same
// transaction as every other restore. Pure functions, no React Native.
//
// What the old app stored: one BlockOneSubjectModel per subject and
// half-year (1–4), single grades in GradeModel, the exam subjects in
// BlockTwoSubjectModel and half-year goals in SubjectGoalModel. It knew
// Saxony only and no Abitur year, so the student confirms the year.

import { defaultRulesetFor } from "@domain/index";
import type { CatalogSubject, ExamSlot, StateCode } from "@domain/model";
import { BASE_CATALOG } from "@domain/rulesets/catalog";
import type {
  CourseRow,
  ExamResultRow,
  GradeRow,
  SubjectRow,
  TableRows,
} from "@services/database";
import { createId } from "@utils/id";
import { defaultSubjectColor } from "@utils/subjectColor";

const STATE: StateCode = "SN";

/** `NotenTyp` of the old app (values as stored in GradeModel.Type). */
const LEGACY_KIND = { lk: 1, klausur: 2, goal: 5, final: 6 } as const;

export interface LegacySubjectRow {
  Name: string | null;
  /** 1–4 */
  Semester: number | null;
  /** Half-year result entered by the student. */
  FinalGrade: number | null;
  Goal: number | null;
  IsAdvancedCourse: number | null;
}

export interface LegacyGradeRow {
  Grade: number | null;
  Type: number | null;
  Semester: number | null;
  SubjectName: string | null;
  /** Local time in seconds since 0001-01-01 (.NET ticks / 10^7). */
  UpdatedSeconds: number | null;
  /** .NET ticks; null or 0 = not deleted. */
  DeletedAt: number | null;
}

export interface LegacyExamRow {
  /** 1–5 */
  SubjectNumber: number | null;
  /** Null while no subject is chosen. */
  Name: string | null;
  WrittenGrade: number | null;
  OralGrade: number | null;
  AdditionalOralGrade: number | null;
  DeletedAt: number | null;
}

export interface LegacyGoalRow {
  SubjectName: string | null;
  Semester: number | null;
  GoalGrade: number | null;
  DeletedAt: number | null;
}

/** The rows read from the old database (never its account table). */
export interface LegacyRows {
  subjects: LegacySubjectRow[];
  grades: LegacyGradeRow[];
  exams: LegacyExamRow[];
  goals: LegacyGoalRow[];
}

/** Tables of AbiSax 1.0.x (AbiSaxData001.db3), one HjFach per half-year. */
export interface FirstVersionRows {
  subjects: {
    Id: number;
    Name: string | null;
    /** 1–4 */
    Halbjahr: number | null;
    Endnote: number | null;
    IsLK: number | null;
  }[];
  grades: { FachId: number; Note: number | null; Typ: number | null }[];
  exams: {
    PrNummer: number | null;
    Name: string | null;
    NoteSchriftlich: number | null;
    NoteMuendlich: number | null;
    NachNoteMuendlich: number | null;
  }[];
}

/**
 * AbiSax 1.0.x → rows of 1.1. The old app moved them itself only when a new
 * account was registered, so a direct update to 2.0 still finds them here.
 * Grades carried no date.
 */
export function fromFirstVersion(rows: FirstVersionRows): LegacyRows {
  const byId = new Map(rows.subjects.map((row) => [row.Id, row]));
  // Written and oral exam grades are in PrFach; other kinds would point to
  // the wrong subject, because PrFach counts its own ids.
  const kinds: (number | null)[] = Object.values(LEGACY_KIND);
  return {
    subjects: rows.subjects.map((row) => ({
      Name: row.Name,
      Semester: row.Halbjahr,
      FinalGrade: row.Endnote,
      Goal: null,
      IsAdvancedCourse: row.IsLK,
    })),
    grades: rows.grades.flatMap((row) => {
      const subject = byId.get(row.FachId);
      if (!subject || !kinds.includes(row.Typ)) return [];
      return [
        {
          Grade: row.Note,
          Type: row.Typ,
          Semester: subject.Halbjahr,
          SubjectName: subject.Name,
          UpdatedSeconds: null,
          DeletedAt: null,
        },
      ];
    }),
    exams: rows.exams.map((row) => ({
      SubjectNumber: row.PrNummer,
      Name: row.Name,
      WrittenGrade: row.NoteSchriftlich,
      OralGrade: row.NoteMuendlich,
      AdditionalOralGrade: row.NachNoteMuendlich,
      DeletedAt: null,
    })),
    goals: [],
  };
}

/** Names of the old app that differ from the catalog. "Französich" sic. */
const CATALOG_KEYS: Record<string, string> = {
  mathe: "ma",
  französich: "fr",
  "g/r/w": "grw",
  geografie: "geo",
  // The old app had one "Religion"; the denomination does not change a rule.
  religion: "rel_ev",
};

const HALF_YEARS = 4;
const SLOTS: ExamSlot[] = ["P1", "P2", "P3", "P4", "P5"];
/** Seconds from 0001-01-01 to 1970-01-01. */
const UNIX_OFFSET = 62_135_596_800;

const nameKey = (name: string | null): string =>
  (name ?? "").trim().toLocaleLowerCase("de");

const points = (value: number | null | undefined): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= 15
    ? value
    : null;

const halfYear = (semester: number | null): number | null =>
  semester !== null &&
  Number.isInteger(semester) &&
  semester >= 1 &&
  semester <= HALF_YEARS
    ? semester - 1
    : null;

/** Calendar date of a grade; null for the unset value of the old app. */
const dateOf = (seconds: number | null): Date | null => {
  if (seconds === null || seconds <= UNIX_OFFSET) return null;
  const date = new Date((seconds - UNIX_OFFSET) * 1000);
  return Number.isNaN(date.getTime()) ? null : date;
};

const live = (row: { DeletedAt: number | null }): boolean => !row.DeletedAt;

/** Single grades worth taking over (goals and results are stored apart). */
const isSingleGrade = (row: LegacyGradeRow): boolean =>
  live(row) &&
  points(row.Grade) !== null &&
  halfYear(row.Semester) !== null &&
  row.Type !== LEGACY_KIND.goal &&
  row.Type !== LEGACY_KIND.final;

export interface LegacySummary {
  subjects: number;
  grades: number;
  /** Half-year results. */
  results: number;
  /** Year the dates of the grades point to; null without dated grades. */
  abiturYear: number | null;
}

/**
 * Abitur year from the newest half-year with dated grades: a grade of 11/I
 * from November 2026 belongs to the Abitur 2028. The old app stored when a
 * grade was typed in, so the middle date counts, not one late entry.
 */
export function guessAbiturYear(rows: LegacyRows): number | null {
  const dated = rows.grades.filter(isSingleGrade).flatMap((row) => {
    const date = dateOf(row.UpdatedSeconds);
    const half = halfYear(row.Semester);
    return date && half !== null ? [{ date, half }] : [];
  });
  if (dated.length === 0) return null;
  const newest = Math.max(...dated.map((item) => item.half));
  const years = dated
    .filter((item) => item.half === newest)
    .map(({ date }) => {
      const schoolYear =
        date.getUTCMonth() >= 7
          ? date.getUTCFullYear()
          : date.getUTCFullYear() - 1;
      return schoolYear + (newest < 2 ? 2 : 1);
    })
    .sort((a, b) => a - b);
  return years[Math.floor((years.length - 1) / 2)] ?? null;
}

interface SubjectDraft {
  row: SubjectRow;
  courses: CourseRow[];
}

const catalogSubjectOf = (
  name: string,
  catalog: readonly CatalogSubject[],
): CatalogSubject | undefined => {
  const key = nameKey(name);
  return catalog.find(
    (item) =>
      item.key === CATALOG_KEYS[key] ||
      item.name.toLocaleLowerCase("de") === key,
  );
};

/** All data of the old app as backup tables for the chosen Abitur year. */
export function legacyToTables(
  rows: LegacyRows,
  abiturYear: number,
  now: string,
): TableRows {
  const ruleset = defaultRulesetFor(STATE, abiturYear);
  const drafts = new Map<string, SubjectDraft>();
  const usedColors: (string | null)[] = [];

  // Subjects in the order of the old app, Leistungskurse first.
  const ordered = [...rows.subjects].sort(
    (a, b) => Number(!!b.IsAdvancedCourse) - Number(!!a.IsAdvancedCourse),
  );
  const subjectOf = (name: string | null): SubjectDraft | null => {
    const key = nameKey(name);
    if (name === null || key === "") return null;
    const known = drafts.get(key);
    if (known) return known;
    const entry = catalogSubjectOf(name, ruleset.catalog);
    // Not in the Saxon catalog (Sorbisch): an own subject with the right
    // field and tags, so nothing the student entered is lost.
    const base =
      entry ??
      Object.values(BASE_CATALOG).find((item) => nameKey(item.name) === key);
    const tags = base?.tags ?? [];
    const color = defaultSubjectColor(
      { catalogKey: entry?.key ?? null, tags },
      usedColors,
    );
    usedColors.push(color);
    const id = createId();
    const religion = key === "religion";
    const draft: SubjectDraft = {
      row: {
        id,
        catalog_key: entry?.key ?? null,
        name: religion ? "Religion" : (base?.name ?? name.trim()),
        short_name: religion ? "Rel" : (base?.shortName ?? null),
        field: base?.field ?? "other",
        tags: JSON.stringify(tags),
        level: "basic",
        exam_slot: null,
        exam_weight_percent: ruleset.defaults.examWeightPercent,
        color,
        sort_order: drafts.size,
        created_at: now,
        updated_at: now,
      },
      courses: ruleset.halfYears.map((_, half_year) => ({
        subject_id: id,
        half_year,
        taken: 1,
        official_points: null,
        inclusion: "auto",
        target_points: null,
      })),
    };
    drafts.set(key, draft);
    return draft;
  };

  for (const row of ordered) {
    const subject = subjectOf(row.Name);
    if (!subject) continue;
    if (row.IsAdvancedCourse) subject.row.level = "elevated";
    const course = subject.courses[halfYear(row.Semester) ?? -1];
    if (!course) continue;
    course.official_points ??= points(row.FinalGrade);
    course.target_points ??= points(row.Goal);
  }

  const grades: GradeRow[] = [];
  for (const row of rows.grades) {
    const half = halfYear(row.Semester);
    const value = points(row.Grade);
    if (!live(row) || half === null || value === null) continue;
    const subject = subjectOf(row.SubjectName);
    const course = subject?.courses[half];
    if (!subject || !course) continue;
    if (row.Type === LEGACY_KIND.final) {
      course.official_points ??= value;
    } else if (row.Type === LEGACY_KIND.goal) {
      course.target_points ??= value;
    } else {
      const date = dateOf(row.UpdatedSeconds);
      grades.push({
        id: createId(),
        subject_id: subject.row.id,
        half_year: half,
        kind: row.Type === LEGACY_KIND.klausur ? "exam" : "other",
        points: value,
        weight: 1,
        title: null,
        date: date ? date.toISOString().slice(0, 10) : null,
        created_at: date ? date.toISOString() : now,
      });
    }
  }

  for (const row of rows.goals) {
    if (!live(row)) continue;
    const course = subjectOf(row.SubjectName)?.courses[
      halfYear(row.Semester) ?? -1
    ];
    if (course) course.target_points ??= points(row.GoalGrade);
  }

  const results: ExamResultRow[] = [];
  const assigned = new Set<string>();
  // A chosen subject has a name. The old flag IsPicked does not tell: it was
  // only ever set for the two Leistungskurse, never for P3–P5.
  for (const row of rows.exams) {
    const slot = SLOTS[(row.SubjectNumber ?? 0) - 1];
    if (!slot || assigned.has(slot) || !live(row)) continue;
    const subject = subjectOf(row.Name);
    if (!subject || subject.row.exam_slot) continue;
    subject.row.exam_slot = slot;
    assigned.add(slot);
    const written = points(row.WrittenGrade);
    const oral = points(row.OralGrade);
    // P1–P3 are written, P4 and P5 oral.
    const main = slot <= "P3" ? (written ?? oral) : (oral ?? written);
    const extra = points(row.AdditionalOralGrade);
    if (main === null && extra === null) continue;
    results.push({
      slot,
      main_points: main,
      oral_points: extra,
      updated_at: now,
    });
  }

  const subjects = [...drafts.values()];
  return {
    profile: [
      {
        id: 1,
        state: STATE,
        ruleset_id: ruleset.id,
        abitur_year: abiturYear,
        exam_variant_id: ruleset.examVariants[0]?.id ?? null,
        target_tenths: null,
        // The onboarding ends on its summary, where everything is checked.
        onboarding_completed_at: null,
        created_at: now,
        updated_at: now,
      },
    ],
    subjects: subjects.map((subject) => subject.row),
    courses: subjects.flatMap((subject) => subject.courses),
    grades,
    exam_results: results,
    extra_results: [],
  };
}

/** What the offer shows; null when the old app holds nothing to take over. */
export function summarizeLegacy(rows: LegacyRows): LegacySummary | null {
  const names = new Set(
    rows.subjects.map((row) => nameKey(row.Name)).filter(Boolean),
  );
  const grades = rows.grades.filter(isSingleGrade).length;
  if (names.size === 0 && grades === 0) return null;
  const results = new Set(
    rows.subjects
      .filter(
        (row) =>
          points(row.FinalGrade) !== null && halfYear(row.Semester) !== null,
      )
      .map((row) => `${nameKey(row.Name)}#${row.Semester}`),
  ).size;
  return {
    subjects: names.size,
    grades,
    results,
    abiturYear: guessAbiturYear(rows),
  };
}
