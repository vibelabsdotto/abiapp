// Onboarding: welcome. "Backup wiederherstellen" replaces the data and
// finishes the onboarding, so the app opens with the restored profile.
// After a restart in the middle the flow continues where it was: the steps
// up to there go back on the stack, with the welcome at its bottom.

import React, { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useNavigation, useRouter } from "expo-router";
import { CommonActions } from "expo-router/react-navigation";

import { WelcomeView } from "@components/onboarding/WelcomeView";
import { routeOf } from "@components/onboarding/steps";
import { importBackupInteractive } from "@components/setup";
import { pastHalfYearsOf } from "@hooks/usePastResults";
import { useProfileDraft } from "@hooks/useSetupDraft";
import { useTranslation } from "@locales/index";
import { useCourseStore } from "@stores/courseStore";
import { useOnboardingStory } from "@stores/onboardingStory";
import { useProfileStore } from "@stores/profileStore";
import { useThemeStore } from "@stores/themeStore";
import { resumeSteps, type OnboardingPlace } from "@utils/onboardingStory";

/** Saved profile, else the state chosen before the year created one. */
const loadDraft = () => {
  const draft = useProfileDraft.getState();
  if (draft.state !== null) return;
  const { profile } = useProfileStore.getState();
  draft.initFrom(profile);
  // Closed on the year page: the state tapped last, not the saved one.
  const { state, place } = useOnboardingStory.getState();
  if (state && (!profile || place === "year")) draft.setState(state);
};

/** Only the first welcome after the app start resumes, never a later one. */
let resumed = false;

/** Steps to put back on the stack; empty on a first start. */
const stepsToResume = (): OnboardingPlace[] => {
  if (resumed) return [];
  loadDraft();
  return stepsTo(useOnboardingStory.getState().place);
};

/** The steps up to `place` that have the data they need. */
const stepsTo = (place: OnboardingPlace | null): OnboardingPlace[] => {
  const { profile } = useProfileStore.getState();
  return resumeSteps(place, {
    state: useProfileDraft.getState().state !== null,
    profile: profile !== null,
    subjects: useCourseStore.getState().subjects.length > 0,
    history:
      pastHalfYearsOf(profile, useCourseStore.getState().courses).length > 0,
  });
};

export default function OnboardingWelcomeScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { locale } = useTranslation();
  const colors = useThemeStore((state) => state.colors);
  const [restoring, setRestoring] = useState(false);
  const [resume] = useState(stepsToResume);

  /** Puts these steps on the stack above the welcome. */
  const openSteps = useCallback(
    (steps: { name: string; params?: Record<string, string> }[]) => {
      const state = navigation.getState();
      if (!state) return;
      // A reset needs the complete state; routes without a key are new, the
      // welcome among them (it then shows itself when the student goes back).
      const routes = [{ name: "index" }, ...steps];
      navigation.dispatch(
        CommonActions.reset({ ...state, index: routes.length - 1, routes }),
      );
    },
    [navigation],
  );

  useEffect(() => {
    resumed = true;
    if (resume.length > 0) openSteps(resume.map(routeOf));
  }, [openSteps, resume]);

  const start = useCallback(() => {
    loadDraft();
    router.push("/(onboarding)/goal");
  }, [router]);

  const restore = useCallback(async () => {
    setRestoring(true);
    try {
      await importBackupInteractive(locale);
    } finally {
      setRestoring(false);
    }
  }, [locale]);

  // Everything but the overall goal came from AbiSax: ask for it, then the
  // summary shows what was taken over and leads to every step.
  const openTakenOver = useCallback(() => {
    const { profile } = useProfileStore.getState();
    useProfileDraft.getState().initFrom(profile);
    const story = useOnboardingStory.getState();
    if (profile) story.chooseState(profile.state);
    story.visit("done");
    openSteps([
      ...stepsTo("done").map(routeOf),
      { ...routeOf("goal"), params: { edit: "1" } },
    ]);
  }, [openSteps]);

  if (resume.length > 0) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  return (
    <WelcomeView
      onStart={start}
      onRestore={() => void restore()}
      onLegacyTaken={openTakenOver}
      restoring={restoring}
    />
  );
}
