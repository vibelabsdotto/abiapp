// Onboarding: Bundesland. One tap chooses and advances.

import React from "react";

import { useOnboardingStep } from "@components/onboarding/steps";
import { OnboardingStep, StatePicker } from "@components/setup";
import type { StateCode } from "@domain/model";
import { useProfileDraft } from "@hooks/useSetupDraft";
import { useTranslation } from "@locales/index";
import { useOnboardingStory } from "@stores/onboardingStory";

export default function OnboardingStateScreen() {
  const { t } = useTranslation();
  // Another state needs its year and rules: also while editing the year
  // page comes next and saves both.
  const { progress, open } = useOnboardingStep("state");
  const state = useProfileDraft((draft) => draft.state);
  const setState = useProfileDraft((draft) => draft.setState);
  const remember = useOnboardingStory((story) => story.chooseState);

  const choose = (code: StateCode) => {
    setState(code);
    remember(code);
    open("year");
  };

  return (
    <OnboardingStep
      title={t("onboarding.state.title")}
      intro={t("onboarding.state.intro")}
      {...progress}
    >
      <StatePicker value={state} onChange={choose} />
    </OnboardingStep>
  );
}
