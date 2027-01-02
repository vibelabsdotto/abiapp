// Onboarding story: one question and its scene on one page (`question`
// param). "Weiter" in the scene leads on; "Überspringen" goes straight to
// the state.

import React from "react";
import { useLocalSearchParams } from "expo-router";

import { useOnboardingStep } from "@components/onboarding/steps";
import { StoryPage } from "@components/onboarding/story/StoryPage";
import { isQuestion } from "@utils/onboardingStory";

export default function OnboardingStoryScreen() {
  const params = useLocalSearchParams<{ question?: string }>();
  const question = isQuestion(params.question) ? params.question : "explain";
  const { progress, nextLabel, go, open, skip } = useOnboardingStep(question);

  return (
    <StoryPage
      // A new question is a new page, never a reused one.
      key={question}
      question={question}
      progress={progress}
      continueLabel={nextLabel}
      onContinue={() => go(question === "explain" ? "focus" : "flow")}
      onSkip={(at) => {
        skip(question, at === "question" ? question : undefined);
        open("state");
      }}
    />
  );
}
