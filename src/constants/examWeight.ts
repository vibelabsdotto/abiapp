// Shares of the Klausuren in the half-year prognosis offered in menus.

const PRESETS: readonly number[] = [25, 33, 50, 67, 75];

/** The presets plus the current share when it is none of them, sorted. */
export const examWeightChoices = (current: number | null): number[] =>
  current === null || PRESETS.includes(current)
    ? [...PRESETS]
    : [...PRESETS, current].sort((a, b) => a - b);
