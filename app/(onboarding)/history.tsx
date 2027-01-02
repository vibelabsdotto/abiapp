// Onboarding: "Bisherige Halbjahre". Only when a half-year is finished:
// the report cards so far, one tap per result, so the last page shows the
// student's real prognosis instead of an empty app. Everything can stay
// open; settings → "Bisherige Halbjahre" is the same page.

import React, { useRef, useState } from "react";
import { Platform, type ScrollViewInstance } from "react-native";
import { useHeaderHeight } from "expo-router/react-navigation";

import { useOnboardingStep } from "@components/onboarding/steps";
import {
  OnboardingStep,
  PastResultsGrid,
  PastResultsKeypad,
} from "@components/setup";
import { formatGrade } from "@components/ui";
import { useEvaluation } from "@hooks/useEvaluation";
import { usePastResults } from "@hooks/usePastResults";
import { useTranslation } from "@locales/index";

export default function OnboardingHistoryScreen() {
  const { t, locale } = useTranslation();
  const { editing, progress, nextLabel, go } = useOnboardingStep("history");
  const headerHeight = useHeaderHeight();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const draft = usePastResults();
  const { evaluation } = useEvaluation();
  const [saving, setSaving] = useState(false);
  const { filled, total } = draft.progress;
  const tenths = evaluation?.total.gradeTenths ?? null;

  const next = async () => {
    setSaving(true);
    await draft.flush();
    setSaving(false);
    go("source");
  };

  return (
    <OnboardingStep
      title={t("onboarding.history.title")}
      intro={t("onboarding.history.intro")}
      {...progress}
      scrollRef={scrollRef}
      accessory={<PastResultsKeypad draft={draft} />}
      footerNote={
        // Always there: the keypad must not move under the finger.
        [
          t("onboarding.history.count", { count: filled, total }),
          filled > 0 && tenths !== null
            ? t("onboarding.history.grade", {
                grade: formatGrade(tenths, locale),
              })
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      }
      primary={{
        title:
          filled === 0 && !editing ? t("onboarding.history.later") : nextLabel,
        loading: saving,
        onPress: () => void next(),
      }}
    >
      <PastResultsGrid
        draft={draft}
        scrollRef={scrollRef}
        topInset={Platform.OS === "ios" ? headerHeight : 0}
      />
    </OnboardingStep>
  );
}
