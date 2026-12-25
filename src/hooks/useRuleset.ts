// RulesetSummary of the profile's ruleset (labels, catalog, variants).

import { useMemo } from "react";

import { getRulesetSummary } from "@domain/index";
import type { ExamSlot, ExamVariantInfo, RulesetSummary } from "@domain/model";
import { useTranslation } from "@locales/index";
import type { SubjectRecord } from "@services/database";
import { tryDomain, usableExamSlots } from "@stores/domainAccess";
import { useProfileStore } from "@stores/profileStore";

export function useRuleset(): {
  ruleset: RulesetSummary | null;
  error: string | null;
} {
  const rulesetId = useProfileStore(
    (state) => state.profile?.rulesetId ?? null,
  );
  return useMemo(() => {
    if (!rulesetId) return { ruleset: null, error: null };
    const result = tryDomain(() => getRulesetSummary(rulesetId));
    return { ruleset: result.value, error: result.error };
  }, [rulesetId]);
}

const EMPTY: string[] = [];

/** Half-year labels of the profile's ruleset ([] while unavailable). */
export function useHalfYearLabels(): string[] {
  const { ruleset } = useRuleset();
  return ruleset?.halfYears ?? EMPTY;
}

/** Exam variant the engine uses: the chosen one, else the first. */
export function examVariantOf(
  ruleset: RulesetSummary | null,
  variantId: string | null | undefined,
): ExamVariantInfo | null {
  if (!ruleset) return null;
  return (
    ruleset.examVariants.find((variant) => variant.id === variantId) ??
    ruleset.examVariants[0] ??
    null
  );
}

/**
 * Exam slot of a subject in the chosen variant. A slot the variant does not
 * have (P5 while the Besondere Lernleistung takes its place) is none.
 */
export function useExamSlotOf(): (
  subject: Pick<SubjectRecord, "examSlot">,
) => ExamSlot | null {
  const profile = useProfileStore((state) => state.profile);
  const usable = useMemo(
    () => (profile ? usableExamSlots(profile) : null),
    [profile],
  );
  return ({ examSlot }) =>
    examSlot && (!usable || usable.has(examSlot)) ? examSlot : null;
}

/** Labels longer than this ("1. Kurshalbjahr") do not fit into columns. */
const LONG_LABEL = 6;

/** Half-year label for columns and tabs: "Q1.1", or "HJ 1" for long ones. */
export function useShortHalfYear(): (
  label: string,
  halfYear: number,
) => string {
  const { t } = useTranslation();
  return (label, halfYear) =>
    label.length > LONG_LABEL
      ? t("setup.past.halfYear", { index: halfYear + 1 })
      : label;
}

/**
 * Version label without the state ("Abitur ab 2027" instead of
 * "Sachsen · Abitur ab 2027") for places that show the state right above.
 */
export function rulesetVersionLabel(ruleset: RulesetSummary): string {
  const prefix = `${ruleset.stateName} · `;
  return ruleset.label.startsWith(prefix)
    ? ruleset.label.slice(prefix.length)
    : ruleset.label;
}
