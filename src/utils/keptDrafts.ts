// Choices of a setup step that were not confirmed with "Weiter" yet. The
// onboarding keeps them, so going back or closing the app loses nothing.
// Pure functions: what of a kept draft still fits the saved data, and
// whether a draft differs from it at all.

import type { ExamSlot, SubjectField } from "@domain/model";

export interface CustomSubjectDraft {
  /** Stable row key: subject id or a temporary key for new subjects. */
  key: string;
  /** Saved subject; null until the draft is saved. */
  subjectId: string | null;
  name: string;
  field: SubjectField;
  selected: boolean;
  /** Catalog subject of another state (counts as own subject if kept). */
  orphan: boolean;
}

/** What stands in the form "Eigenes Fach hinzufügen". */
export interface TypedSubject {
  name: string;
  field: SubjectField | null;
}

export interface SubjectsChoice {
  /** Catalog keys. */
  keys: string[];
  custom: CustomSubjectDraft[];
  typed: TypedSubject;
}

export type ExamAssignment = Partial<Record<ExamSlot, string | null>>;

export interface ExamsChoice {
  variantId: string | null;
  assignment: ExamAssignment;
  /** Elevated subjects the choice was made for. */
  elevatedIds: string[];
}

export interface KeptDrafts {
  subjects?: SubjectsChoice;
  /** Ids of the elevated subjects. */
  levels?: string[];
  exams?: ExamsChoice;
}

export const sameMembers = (
  a: readonly string[],
  b: readonly string[],
): boolean => a.length === b.length && a.every((item) => b.includes(item));

/**
 * The kept subject choice on top of the saved one: subjects the current
 * state does not offer and own subjects deleted since are dropped.
 */
export function restoreSubjects(
  kept: SubjectsChoice | undefined,
  saved: Pick<SubjectsChoice, "keys" | "custom">,
  catalogKeys: { has: (key: string) => boolean },
): SubjectsChoice {
  if (!kept) return { ...saved, typed: { name: "", field: null } };
  const savedIds = new Set(saved.custom.map((item) => item.subjectId));
  const keptIds = new Set(kept.custom.map((item) => item.subjectId));
  return {
    keys: kept.keys.filter((key) => catalogKeys.has(key)),
    custom: [
      // Own subjects the kept choice does not know (left over by a change
      // of the state) stay in the list.
      ...saved.custom.filter((item) => !keptIds.has(item.subjectId)),
      ...kept.custom.filter(
        (item) => item.subjectId === null || savedIds.has(item.subjectId),
      ),
    ],
    typed: kept.typed,
  };
}

export const subjectsDiffer = (
  draft: SubjectsChoice,
  saved: Pick<SubjectsChoice, "keys" | "custom">,
): boolean =>
  draft.typed.name.trim().length > 0 ||
  !sameMembers(draft.keys, saved.keys) ||
  draft.custom.length !== saved.custom.length ||
  draft.custom.some((item) => item.subjectId === null || !item.selected);

/** Kept exam choice; void once other subjects are elevated. */
export const restoreExams = (
  kept: ExamsChoice | undefined,
  elevatedIds: readonly string[],
): Omit<ExamsChoice, "elevatedIds"> | null =>
  kept && sameMembers(kept.elevatedIds, elevatedIds)
    ? { variantId: kept.variantId, assignment: kept.assignment }
    : null;

export const examsDiffer = (
  draft: Omit<ExamsChoice, "elevatedIds">,
  saved: Omit<ExamsChoice, "elevatedIds">,
): boolean => {
  const slots = new Set([
    ...Object.keys(draft.assignment),
    ...Object.keys(saved.assignment),
  ] as ExamSlot[]);
  return (
    draft.variantId !== saved.variantId ||
    [...slots].some(
      (slot) =>
        (draft.assignment[slot] ?? null) !== (saved.assignment[slot] ?? null),
    )
  );
};
