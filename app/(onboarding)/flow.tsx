// Onboarding, last story page: how the parts of the app work together.
// Three cards, one per tab, in the order of the daily use: enter a grade,
// AbiApp picks the courses that count, the overview shows the average and
// what is missing for the goal.

import React from "react";

import { useOnboardingStep } from "@components/onboarding/steps";
import { FlowCards } from "@components/onboarding/story/FlowCards";
import { OnboardingStep } from "@components/setup";
import { useTranslation } from "@locales/index";

export default function OnboardingFlowScreen() {
  const { t } = useTranslation();
  const { progress, go } = useOnboardingStep("flow");

  return (
    <OnboardingStep
      title={t("onboarding.flow.title")}
      {...progress}
      primary={{
        title: t("onboarding.flow.setUp"),
        onPress: () => go("state"),
      }}
    >
      <FlowCards />
    </OnboardingStep>
  );
}
