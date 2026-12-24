// What every onboarding step shares: its number in the flow, where it
// leads, and that the app remembers it for a restart. With `edit=1` the
// step was opened from the summary on the last page: no step number, the
// button says "Übernehmen" and leads back there.

import { useCallback } from "react";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
  type Href,
} from "expo-router";

import { usePastHalfYears } from "@hooks/usePastResults";
import { useTranslation } from "@locales/index";
import { useOnboardingStory } from "@stores/onboardingStory";
import { useProfileStore } from "@stores/profileStore";
import {
  stepProgress,
  type OnboardingPlace,
  type OnboardingStepId,
} from "@utils/onboardingStory";

/** Route of a step (explain and focus share the story page). */
export const routeOf = (
  place: OnboardingPlace,
): { name: string; params?: Record<string, string> } =>
  place === "explain" || place === "focus"
    ? { name: "story", params: { question: place } }
    : { name: place };

export const hrefOf = (place: OnboardingPlace, edit = false): Href => {
  const { name, params } = routeOf(place);
  return {
    pathname: `/(onboarding)/${name}`,
    params: { ...params, ...(edit ? { edit: "1" } : null) },
  } as Href;
};

/** Remembers the step on screen, so a restart opens it again. */
export const useVisit = (place: OnboardingPlace, enabled = true): void => {
  const visit = useOnboardingStory((state) => state.visit);
  useFocusEffect(
    useCallback(() => {
      if (enabled) visit(place);
    }, [enabled, place, visit]),
  );
};

export function useOnboardingStep(id: OnboardingStepId) {
  const router = useRouter();
  const { t } = useTranslation();
  const editing = useLocalSearchParams<{ edit?: string }>().edit === "1";
  const skippedAt = useOnboardingStory((state) => state.skippedAt);
  const skip = useOnboardingStory((state) => state.skip);
  const applyEdit = useOnboardingStory((state) => state.applyEdit);
  const past = usePastHalfYears();
  // Before the year is known the history counts: most students have one.
  const hasProfile = useProfileStore((state) => state.profile !== null);
  const { step, total } = stepProgress(id, {
    skippedAt,
    hasHistory: !hasProfile || past.length > 0,
  });
  useVisit(id, !editing);

  return {
    editing,
    /** Spread into OnboardingStep. */
    progress: editing ? {} : { step, totalSteps: total },
    nextLabel: t(editing ? "onboarding.apply" : "onboarding.next"),
    /** On to the next step; while editing back to the summary. */
    go: (next: OnboardingPlace) => {
      if (!editing) {
        router.push(hrefOf(next));
        return;
      }
      applyEdit();
      router.dismissTo("/(onboarding)/done");
    },
    /** Opens a step inside the same mode. */
    open: (place: OnboardingPlace) => router.push(hrefOf(place, editing)),
    skip,
  };
}
