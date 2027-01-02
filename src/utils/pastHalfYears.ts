// "Bisherige Halbjahre": which half-years already have a report card, and
// the order in which their results are typed in. Pure functions.

export interface PastCell {
  subjectId: string;
  halfYear: number;
}

/** What one cell holds; `taken: false` is "nicht belegt". */
export interface PastValue {
  points: number | null;
  taken: boolean;
}

/** First month (0-based) in which the last half-year is graded: April. */
const LAST_GRADED_MONTH = 3;

/**
 * Half-years with a report card on `date`, in order: all before the one
 * the calendar names. The calendar never leaves the last half-year; its
 * courses are graded before the exams, so it is added from April of the
 * Abitur year.
 */
export function pastHalfYears(input: {
  /** Calendar half-year (index), without looking at entered data. */
  current: number;
  halfYearCount: number;
  abiturYear: number;
  date: Date;
}): number[] {
  const { current, halfYearCount, abiturYear, date } = input;
  const last = halfYearCount - 1;
  const graded =
    current === last && date >= new Date(abiturYear, LAST_GRADED_MONTH, 1);
  return Array.from(
    { length: Math.max(0, graded ? halfYearCount : current) },
    (_, halfYear) => halfYear,
  );
}

/**
 * False before the first half-year begins: half a year later the calendar
 * still names the first one.
 */
export function hasStartedQualification(
  halfYearOn: (date: Date) => number,
  date: Date,
): boolean {
  const later = new Date(date);
  later.setMonth(later.getMonth() + 6);
  return halfYearOn(date) > 0 || halfYearOn(later) > 0;
}

/** One report card after the other: all subjects of a half-year, then the next. */
export const pastCells = (
  subjectIds: readonly string[],
  halfYears: readonly number[],
): PastCell[] =>
  halfYears.flatMap((halfYear) =>
    subjectIds.map((subjectId) => ({ subjectId, halfYear })),
  );

export const sameCell = (a: PastCell | null, b: PastCell | null): boolean =>
  a !== null &&
  b !== null &&
  a.subjectId === b.subjectId &&
  a.halfYear === b.halfYear;

const isOpen = (value: PastValue): boolean =>
  value.taken && value.points === null;

/**
 * The next cell that still needs a value, after `from` and then from the
 * start again; null when every course has one.
 */
export function nextOpenCell(
  cells: readonly PastCell[],
  valueOf: (cell: PastCell) => PastValue,
  from: PastCell | null,
): PastCell | null {
  const start = cells.findIndex((cell) => sameCell(cell, from)) + 1;
  const order = [...cells.slice(start), ...cells.slice(0, start)];
  return (
    order.find((cell) => !sameCell(cell, from) && isOpen(valueOf(cell))) ?? null
  );
}

/** How many of the taken courses have a result. */
export function pastProgress(
  cells: readonly PastCell[],
  valueOf: (cell: PastCell) => PastValue,
): { filled: number; total: number } {
  const taken = cells.map(valueOf).filter((value) => value.taken);
  return {
    filled: taken.filter((value) => value.points !== null).length,
    total: taken.length,
  };
}
