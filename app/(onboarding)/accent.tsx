// Onboarding, second story page: how the app looks, right after the goal:
// the accent colour and light or dark. The preview is the overview's arch
// with the goal just chosen, recoloured live; every scene after it runs in
// this look. Both are the settings' own values: black and "System" stay a
// choice.

import React from "react";
import { StyleSheet, View } from "react-native";

import { Card } from "@components/common/Card";
import { useOnboardingStep } from "@components/onboarding/steps";
import { AccentSwatches } from "@components/settings/AccentSwatches";
import { OnboardingStep } from "@components/setup";
import { GradeHero, SegmentedControl } from "@components/ui";
import { minPointsForGrade } from "@domain/index";
import { useTranslation } from "@locales/index";
import { useStoryTarget } from "@stores/onboardingStory";
import { useThemeStore } from "@stores/themeStore";
import { ThemeMode } from "@apptypes/enums";

export default function OnboardingAccentScreen() {
  const { t } = useTranslation();
  const { editing, progress, nextLabel, go, open, skip } =
    useOnboardingStep("accent");
  const tenths = useStoryTarget();
  const themeMode = useThemeStore((state) => state.themeMode);
  const setThemeMode = useThemeStore((state) => state.setThemeMode);

  return (
    <OnboardingStep
      title={t("onboarding.accent.title")}
      intro={t("onboarding.accent.intro")}
      {...progress}
      onSkip={
        editing
          ? undefined
          : () => {
              skip("accent");
              open("state");
            }
      }
      primary={{ title: nextLabel, onPress: () => go("explain") }}
    >
      <View style={styles.preview}>
        <GradeHero
          gradeTenths={tenths}
          totalPoints={minPointsForGrade(tenths)}
          predicted
          goalTenths={tenths}
          goalPoints={minPointsForGrade(tenths)}
          label={t("onboarding.done.goalLabel")}
          legend={false}
        />
      </View>
      <View style={styles.choices}>
        <Card padding="small">
          <View style={styles.swatches}>
            <AccentSwatches />
          </View>
        </Card>
        <SegmentedControl
          accessibilityLabel={t("settings.theme")}
          options={[
            { value: ThemeMode.System, label: t("settings.themeSystem") },
            { value: ThemeMode.Light, label: t("settings.themeLight") },
            { value: ThemeMode.Dark, label: t("settings.themeDark") },
          ]}
          value={themeMode}
          onChange={setThemeMode}
        />
      </View>
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  preview: {
    paddingTop: 4,
  },
  choices: {
    gap: 12,
  },
  swatches: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
});
