// Keeps the choice of a setup step until "Weiter" saves it, so going back
// or closing the app in the middle loses nothing. Steps opened from the
// summary do not keep: going back there means "leave it as it was".

import { useEffect, useState } from "react";
import { useIsFocused, useLocalSearchParams } from "expo-router";

import { useOnboardingStory } from "@stores/onboardingStory";
import type { KeptDrafts } from "@utils/keptDrafts";

const useEditing = () => useLocalSearchParams<{ edit?: string }>().edit === "1";

/** The choice kept from the last visit, read once. */
export const useKeptDraft = <K extends keyof KeptDrafts>(
  step: K,
): KeptDrafts[K] | undefined => {
  const editing = useEditing();
  const [kept] = useState(() =>
    editing ? undefined : useOnboardingStory.getState().drafts[step],
  );
  return kept;
};

/** Keeps `draft` while this step is on screen; undefined = all saved. */
export const useKeepDraft = <K extends keyof KeptDrafts>(
  step: K,
  draft: KeptDrafts[K] | undefined,
): void => {
  const editing = useEditing();
  // A step further down the stack must not keep its old choice.
  const focused = useIsFocused();
  const keepDraft = useOnboardingStory((state) => state.keepDraft);
  useEffect(() => {
    if (focused && !editing) keepDraft(step, draft);
  }, [draft, editing, focused, keepDraft, step]);
};
