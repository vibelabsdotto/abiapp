// "Bisherige Halbjahre": results of the half-years that already have a
// report card, typed in one after the other. Onboarding step and settings
// share it. Every value is saved at once; the cells show it before the
// write is through, so fast typing never waits.

import { useCallback, useMemo, useRef, useState } from "react";

import { showError } from "@components/common/feedback";
import { useRuleset } from "@hooks/useRuleset";
import { t } from "@locales/index";
import type { ProfileRecord, SubjectRecord } from "@services/database";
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

/** Half-years with a report card today; empty without a profile. */
export function pastHalfYearsOf(
  profile: Pick<ProfileRecord, "rulesetId" | "abiturYear"> | null,
  date: Date = new Date(),
): number[] {
  if (!profile) return [];
  const ruleset = tryDomain(() => getRulesetSummary(profile.rulesetId)).value;
  if (!ruleset) return [];
  return pastHalfYears({
    // Without courses the calendar alone decides: typing results must not
    // add columns under the student's fingers.
    current: currentHalfYearOf(profile, [], date) ?? 0,
    halfYearCount: ruleset.halfYears.length,
    abiturYear: profile.abiturYear,
    date,
  });
}

export function usePastHalfYears(): number[] {
  const profile = useProfileStore((state) => state.profile);
  return useMemo(() => pastHalfYearsOf(profile), [profile]);
}

const keyOf = (cell: PastCell) => `${cell.subjectId}#${cell.halfYear}`;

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
  const halfYears = usePastHalfYears();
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

  const stored = useMemo(() => {
    const values = new Map<string, PastValue>();
    for (const course of courses) {
      values.set(keyOf(course), {
        points: course.officialPoints,
        taken: course.taken,
      });
    }
    return values;
  }, [courses]);
  // Typed values win over the stored ones until the write is through.
  const [typed, setTyped] = useState<Record<string, PastValue>>({});
  const valueOf = useCallback(
    (cell: PastCell): PastValue =>
      typed[keyOf(cell)] ??
      stored.get(keyOf(cell)) ?? { points: null, taken: true },
    [stored, typed],
  );

  const [active, setActive] = useState<PastCell | null>(() =>
    nextOpenCell(cells, valueOf, null),
  );

  const queue = useRef<Promise<void>>(Promise.resolve());
  const write = (cell: PastCell, value: PastValue) => {
    const key = keyOf(cell);
    setTyped((current) => ({ ...current, [key]: value }));
    queue.current = queue.current
      .then(() => setPastResult(cell.subjectId, cell.halfYear, value))
      .catch((error: unknown) => showError(t("setup.saveFailed"), error))
      .then(() =>
        setTyped((current) => {
          // A newer value for the same cell keeps its own entry.
          if (current[key] !== value) return current;
          const rest = { ...current };
          delete rest[key];
          return rest;
        }),
      );
  };

  /** Saves the active cell and moves on to the next open one. */
  const enter = (value: PastValue) => {
    if (!active) return;
    write(active, value);
    setActive(nextOpenCell(cells, valueOf, active));
  };
  const clear = () => {
    if (active) write(active, { points: null, taken: true });
  };

  return {
    ruleset,
    halfYears,
    subjects,
    active,
    setActive,
    valueOf,
    enter,
    clear,
    progress: pastProgress(cells, valueOf),
    /** Resolves when every typed value is in the database. */
    flush: () => queue.current,
  };
}
