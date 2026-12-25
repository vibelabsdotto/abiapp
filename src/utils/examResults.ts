// Exam results are stored per slot (P1..P5) but belong to a subject. When the
// exam subjects change, the results move with them. Pure (Vitest).

/** Slot -> subject id. */
export type SlotAssignment = Readonly<
  Record<string, string | null | undefined>
>;

/**
 * Subject that owns the result of each slot. `usable`: slots of the chosen
 * exam variant that take a subject (null: unknown, all do). A subject can
 * still hold a slot the variant fills without one (Besondere Lernleistung);
 * the result there is not the subject's.
 */
export function resultOwners(
  subjects: readonly { id: string; examSlot: string | null }[],
  usable: ReadonlySet<string> | null,
): SlotAssignment {
  const owners: Record<string, string> = {};
  for (const { id, examSlot } of subjects) {
    if (examSlot && (!usable || usable.has(examSlot))) owners[examSlot] = id;
  }
  return owners;
}

/**
 * Results after the exam subjects changed from `before` to `after`:
 * `kept` with their new slot, `lost` those whose subject is no exam subject
 * any more. `before` comes from `resultOwners`. A result without a subject (Besondere Lernleistung) keeps its
 * slot unless another result moves there.
 */
export function moveExamResults<T extends { slot: string }>(
  results: readonly T[],
  before: SlotAssignment,
  after: SlotAssignment,
): { kept: T[]; lost: T[] } {
  const slotOf = new Map<string, string>();
  for (const [slot, subjectId] of Object.entries(after)) {
    if (subjectId) slotOf.set(subjectId, slot);
  }
  const moved: T[] = [];
  const free: T[] = [];
  const lost: T[] = [];
  for (const result of results) {
    const subjectId = before[result.slot];
    if (!subjectId) {
      free.push(result);
      continue;
    }
    const slot = slotOf.get(subjectId);
    if (slot) moved.push(slot === result.slot ? result : { ...result, slot });
    else lost.push(result);
  }
  const taken = new Set(moved.map((result) => result.slot));
  for (const result of free) {
    // A subject that takes over the slot does not inherit the result.
    if (taken.has(result.slot) || after[result.slot]) lost.push(result);
    else moved.push(result);
  }
  return { kept: moved, lost };
}
