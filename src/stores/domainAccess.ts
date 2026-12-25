// Domain calls from the data layer: thrown engine errors (e.g. an unknown
// ruleset id) become an error value instead of a crash.

import { getRulesetSummary } from "@domain/index";
import type {
  CatalogSubject,
  ExamComponentInfo,
  ExamSlot,
  RulesetSummary,
} from "@domain/model";
import type { ProfileRecord } from "@services/database";

export type DomainResult<T> =
  { value: T; error: null } | { value: null; error: string };

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Runs a domain call and captures a thrown error as a value. */
export function tryDomain<T>(call: () => T): DomainResult<T> {
  try {
    return { value: call(), error: null };
  } catch (error) {
    return { value: null, error: errorMessage(error) };
  }
}

/** Ruleset summary or a descriptive error (used by write actions). */
export function requireRuleset(rulesetId: string): RulesetSummary {
  try {
    return getRulesetSummary(rulesetId);
  } catch (error) {
    throw new Error(
      `Ruleset "${rulesetId}" is not available: ${errorMessage(error)}`,
      { cause: error },
    );
  }
}

/** Catalog `defaultHalfYears` (e.g. W-Seminar only in two terms). */
export const defaultHalfYearsOf = (
  entry: CatalogSubject,
): readonly number[] | undefined => entry.defaultHalfYears;

/** False for components without an exam subject (e.g. BLL). */
export const componentNeedsSubject = (component: ExamComponentInfo): boolean =>
  component.requiresSubject !== false;

/** Slots of the chosen exam variant that take a subject. */
export function usableExamSlots(
  profile: Pick<ProfileRecord, "rulesetId" | "examVariantId">,
): Set<ExamSlot> | null {
  const { value: ruleset } = tryDomain(() =>
    getRulesetSummary(profile.rulesetId),
  );
  const variant =
    ruleset?.examVariants.find((item) => item.id === profile.examVariantId) ??
    ruleset?.examVariants[0];
  if (!variant) return null;
  return new Set(
    variant.components
      .filter(componentNeedsSubject)
      .map((component) => component.slot),
  );
}
