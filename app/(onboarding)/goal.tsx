// Onboarding, first story page: the goal. Same value as the goal editor
// (profile.targetTenths), preselected 2,0. The profile does not exist yet,
// so the story store holds the choice and the year step writes it into the
// new profile (at once when a profile exists: restart mid-onboarding).

import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useOnboardingStep } from "@components/onboarding/steps";
import { GradeGrid } from "@components/overview/GradeGrid";
import { OnboardingStep, showError } from "@components/setup";
import { formatGrade } from "@components/ui";
import { FontScale, NumberType } from "@constants/typography";
import { minPointsForGrade } from "@domain/index";
import { useTranslation } from "@locales/index";
import { useOnboardingStory, useStoryTarget } from "@stores/onboardingStory";
import { useThemeStore } from "@stores/themeStore";

export default function OnboardingGoalScreen() {
  const { t, locale } = useTranslation();
  const { editing, progress, nextLabel, go, open, skip } =
    useOnboardingStep("goal");
  const colors = useThemeStore((state) => state.colors);
  const chooseTarget = useOnboardingStory((state) => state.chooseTarget);
  const commitTarget = useOnboardingStory((state) => state.commitTarget);
  const [selected, setSelected] = useState(useStoryTarget());
  const [saving, setSaving] = useState(false);
  const points = minPointsForGrade(selected);
  const grade = formatGrade(selected, locale);

  const choose = (tenths: number) => {
    setSelected(tenths);
    // Kept right away: going back or closing the app loses nothing.
    if (!editing) chooseTarget(tenths);
  };

  const next = async () => {
    setSaving(true);
    try {
      chooseTarget(selected);
      await commitTarget();
      go("accent");
    } catch (error) {
      showError(t("setup.saveFailed"), error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingStep
      {...progress}
      footerNote={t("onboarding.goal.need", { grade, points })}
      primary={{
        title: nextLabel,
        loading: saving,
        onPress: () => void next(),
      }}
      onSkip={
        editing
          ? undefined
          : () => {
              skip("goal");
              open("state");
            }
      }
      title={t("onboarding.goal.title")}
      intro={t("onboarding.goal.intro")}
    >
      <View
        style={styles.hero}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={t("onboarding.goal.a11y", { grade, points })}
      >
        <Text
          maxFontSizeMultiplier={FontScale.hero}
          style={[NumberType.hero, { color: colors.text }]}
        >
          {grade}
        </Text>
      </View>
      <GradeGrid value={selected} currentTenths={null} onChange={choose} />
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: "center",
    gap: 2,
  },
});
