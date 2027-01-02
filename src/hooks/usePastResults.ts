// "Bisherige Halbjahre": results of the half-years that already have a
// report card, typed in one after the other. Onboarding step and settings
// share it. Every value is saved at once; the cells show it before the
// write is through, so fast typing never waits.

import { useCallback, useMemo, useRef, useState } from "react";

import { showError } from "@components/common/feedback";
import { useRuleset } from "@hooks/useRuleset";
import { t } from "@locales/index";
import type {
  CourseRecord,
  ProfileRecord,
  SubjectRecord,
} from "@services/database";
import { useCourseStore } from "@stores/courseStore";
import { getRulesetSummary } from "@domain/index";
import { tryDomain } from "@stores/domainAccess";
import { currentHalfYearOf } from "@stores/engineInput";
import { useProfileStore } from "@stores/profileStore";
import {
  nextOpenCell,
  pastCells,
  pastHalfYears,
  pastProgress,
  type PastCell,
  type PastValue,
} from "@utils/pastHalfYears";

/**
 * Half-years with a report card today, plus those that already hold a
 * result: after a change of the Abitur year they must stay in sight, because
 * they still count. Empty without a profile.
 */
export function pastHalfYearsOf(
  profile: Pick<ProfileRecord, "rulesetId" | "abiturYear"> | null,
  courses: readonly CourseRecord[],
  date: Date = new Date(),
): number[] {
  if (!profile) return [];
  const ruleset = tryDomain(() => getRulesetSummary(profile.rulesetId)).value;
  if (!ruleset) return [];
  const past = pastHalfYears({
    current: currentHalfYearOf(profile, [], date) ?? 0,
    halfYearCount: ruleset.halfYears.length,
    abiturYear: profile.abiturYear,
    date,
  });
  return ruleset.halfYears
    .map((_, halfYear) => halfYear)
    .filter(
      (halfYear) =>
        past.includes(halfYear) ||
        courses.some(
          (course) =>
            course.halfYear === halfYear && course.officialPoints !== null,
        ),
    );
}

export function usePastHalfYears(): number[] {
  const profile = useProfileStore((state) => state.profile);
  const courses = useCourseStore((state) => state.courses);
  return useMemo(() => pastHalfYearsOf(profile, courses), [profile, courses]);
}

const keyOf = (cell: PastCell) => `${cell.subjectId}#${cell.halfYear}`;

const pastValue = (course: CourseRecord | undefined): PastValue => ({
  points: course?.officialPoints ?? null,
  taken: course?.taken ?? true,
});

/** Elevated subjects first, as in the subjects tab and on report cards. */
const inOrder = (subjects: SubjectRecord[]): SubjectRecord[] => [
  ...subjects.filter((subject) => subject.level === "elevated"),
  ...subjects.filter((subject) => subject.level !== "elevated"),
];

/** Filled and expected results of the finished half-years. */
export function usePastProgress(): { filled: number; total: number } {
  const halfYears = usePastHalfYears();
  const courses = useCourseStore((state) => state.courses);
  return useMemo(() => {
    const past = courses.filter(
      (course) => course.taken && halfYears.includes(course.halfYear),
    );
    return {
      filled: past.filter((course) => course.officialPoints !== null).length,
      total: past.length,
    };
  }, [courses, halfYears]);
}

export function usePastResults() {
  const { ruleset } = useRuleset();
  // Fixed while the page is open: clearing the last result of a half-year
  // must not take its column away under the student's fingers.
  const [halfYears] = useState(usePastHalfYears());
  const records = useCourseStore((state) => state.subjects);
  const courses = useCourseStore((state) => state.courses);
  const setPastResult = useCourseStore((state) => state.setPastResult);

  const subjects = useMemo(() => inOrder(records), [records]);
  const cells = useMemo(
    () =>
      pastCells(
        subjects.map((subject) => subject.id),
        halfYears,
      ),
    [subjects, halfYears],
  );

  const stored = useMemo(
    () => new Map(courses.map((course) => [keyOf(course), course])),
    [courses],
  );
  // Typed values win over the stored ones until the write is through.
  const [typed, setTyped] = useState<Record<string, PastValue>>({});
  const valueOf = useCallback(
    (cell: PastCell) =>
      typed[keyOf(cell)] ?? pastValue(stored.get(keyOf(cell))),
    [stored, typed],
  );

  const [active, setActive] = useState<PastCell | null>(() =>
    nextOpenCell(cells, valueOf, null),
  );
  // Two quick taps can land before the first one is on screen: the second
  // must see its value and the moved mark, not the last render.
  const latest = useRef({ typed, active });
  const mark = (cell: PastCell | null) => {
    latest.current.active = cell;
    setActive(cell);
  };
  const show = (next: Record<string, PastValue>) => {
    latest.current.typed = next;
    setTyped(next);
  };

  const queue = useRef<Promise<void>>(Promise.resolve());
  const write = (cell: PastCell, value: PastValue) => {
    const key = keyOf(cell);
    show({ ...latest.current.typed, [key]: value });
    queue.current = queue.current
      .then(() => setPastResult(cell.subjectId, cell.halfYear, value))
      .catch((error: unknown) => showError(t("setup.saveFailed"), error))
      .then(() => {
        // A newer value for the same cell keeps its own entry.
        if (latest.current.typed[key] !== value) return;
        const rest = { ...latest.current.typed };
        delete rest[key];
        show(rest);
      });
  };

  /** Saves the active cell and moves on to the next open one. */
  const enter = (value: PastValue) => {
    const cell = latest.current.active;
    if (!cell) return;
    write(cell, value);
    // Values whose write is through may be missing in this render's
    // `stored`: ask the store itself.
    const saved = useCourseStore.getState().courses;
    mark(
      nextOpenCell(
        cells,
        (item) =>
          latest.current.typed[keyOf(item)] ??
          pastValue(
            saved.find(
              (course) =>
                course.subjectId === item.subjectId &&
                course.halfYear === item.halfYear,
            ),
          ),
        cell,
      ),
    );
  };
  const clear = () => {
    const cell = latest.current.active;
    if (cell) write(cell, { points: null, taken: true });
  };

  return {
    ruleset,
    halfYears,
    subjects,
    active,
    setActive: mark,
    valueOf,
    enter,
    clear,
    progress: pastProgress(cells, valueOf),
    /** Resolves when every typed value is in the database. */
    flush: () => queue.current,
  };
}
