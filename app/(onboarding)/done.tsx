// Onboarding result: from "keine Ahnung" to "ich weiß, was ich brauche".
// With results of past half-years the arch shows the real prognosis with
// the goal marked on it, without them the goal itself. Below it what it
// takes from here: the uniform average needed in all open courses and
// exams (targetAnalysis). Then what is still open, everything that was set
// up (each row can be changed) and the backup. The button leads straight
// into the first grade ("In welchem Fach?"). Completing the onboarding
// lets Stack.Protected switch to the tabs.

import React, { useCallback, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";

import { CloudBackupSection } from "@components/backup";
import {
  OnboardingIssues,
  OnboardingSummary,
} from "@components/onboarding/OnboardingSummary";
import { useVisit } from "@components/onboarding/steps";
import { OnboardingStep, showError } from "@components/setup";
import {
  GradeHero,
  formatGrade,
  useSubjectVisualResolver,
} from "@components/ui";
import { FontScale, NumberType, Type } from "@constants/typography";
import { minPointsForGrade } from "@domain/index";
import {
  useEvaluation,
  useSetupIssues,
  useTargetAnalysis,
} from "@hooks/useEvaluation";
import { usePastHalfYears, usePastProgress } from "@hooks/usePastResults";
import { useRuleset } from "@hooks/useRuleset";
import { useProfileDraft } from "@hooks/useSetupDraft";
import { useTranslation } from "@locales/index";
import { useCourseStore } from "@stores/courseStore";
import { useFirstGradeIntent } from "@stores/firstGradeIntent";
import { useOnboardingStory } from "@stores/onboardingStory";
import { useProfileStore } from "@stores/profileStore";
import { completeOnboarding } from "@stores/setupActions";
import { useThemeStore } from "@stores/themeStore";

/**
 * State and year start from what is saved: a choice left without
 * "Übernehmen" must not come back when the student goes on from here.
 */
const discardProfileDraft = () => {
  const { profile } = useProfileStore.getState();
  useProfileDraft.getState().initFrom(profile);
  if (profile) useOnboardingStory.getState().chooseState(profile.state);
};

export default function OnboardingDoneScreen() {
  const { t } = useTranslation();
  const subjects = useCourseStore((state) => state.subjects);
  const visualFor = useSubjectVisualResolver();
  const [saving, setSaving] = useState<"grade" | "overview" | null>(null);
  const { ruleset } = useRuleset();
  const past = usePastHalfYears();
  // Grades are already there after taking them over from AbiSax.
  const hasGrades = useCourseStore((state) => state.grades.length > 0);
  const finished = hasGrades || past.length === ruleset?.halfYears.length;
  const finishing = useRef(false);
  useVisit("done");
  useFocusEffect(useCallback(() => discardProfileDraft(), []));

  const finish = async (subjectId: string | null) => {
    // The menu stays usable while saving: finish only once.
    if (finishing.current) return;
    finishing.current = true;
    setSaving(subjectId ? "grade" : "overview");
    try {
      if (subjectId) useFirstGradeIntent.getState().request(subjectId);
      await completeOnboarding();
    } catch (error) {
      useFirstGradeIntent.getState().take();
      showError(t("setup.saveFailed"), error);
      setSaving(null);
      finishing.current = false;
    }
  };

  const { title, standing } = useResult();

  return (
    <OnboardingStep
      title={title}
      // All half-years done or grades taken over: no first grade to enter.
      primary={
        finished
          ? {
              title: t("onboarding.finish"),
              loading: saving !== null,
              onPress: () => void finish(null),
            }
          : undefined
      }
      primaryMenu={
        finished
          ? undefined
          : {
              title: t("onboarding.done.firstGrade"),
              menuTitle: t("home.empty.pickSubject"),
              loading: saving === "grade",
              actions: subjects.map((subject) => ({
                id: subject.id,
                title: subject.name,
                image: visualFor(subject).sf,
              })),
              onSelect: (id) => void finish(id),
            }
      }
      secondary={
        finished
          ? undefined
          : {
              title: t("onboarding.finish"),
              loading: saving === "overview",
              disabled: saving !== null,
              onPress: () => void finish(null),
            }
      }
    >
      <View style={styles.result}>
        {standing}
        <Need />
      </View>
      <OnboardingIssues />
      <OnboardingSummary />
      <CloudBackupSection />
    </OnboardingStep>
  );
}

/** Heading and arch: where the student stands, else where they want to go. */
const useResult = (): { title: string; standing: React.ReactNode } => {
  const { t } = useTranslation();
  const { evaluation } = useEvaluation();
  const { analysis } = useTargetAnalysis();
  const { filled } = usePastProgress();
  const targetTenths = useProfileStore(
    (state) => state.profile?.targetTenths ?? null,
  );
  const goalPoints =
    targetTenths === null
      ? null
      : (analysis?.requiredTotal ?? minPointsForGrade(targetTenths));

  if (filled > 0 && evaluation) {
    return {
      title: t("onboarding.done.standing"),
      standing: (
        <GradeHero
          gradeTenths={evaluation.total.gradeTenths}
          totalPoints={evaluation.total.points}
          maxPoints={evaluation.total.maxPoints}
          predicted={evaluation.total.predicted}
          passed={evaluation.total.passed}
          goalTenths={targetTenths}
          goalPoints={goalPoints}
        />
      ),
    };
  }
  return {
    title: t(
      analysis?.requiredAverageOpen != null && analysis.reachable !== false
        ? "onboarding.done.knowHeading"
        : "onboarding.done.heading",
    ),
    // The goal as a result: the overview's arch in its estimate form.
    standing:
      targetTenths === null ? null : (
        <GradeHero
          gradeTenths={targetTenths}
          totalPoints={minPointsForGrade(targetTenths)}
          predicted
          basis="estimate"
          label={t("onboarding.done.goalLabel")}
          legend={false}
        />
      ),
  };
};

/** What the goal takes from here. */
const Need = () => {
  const { t, locale } = useTranslation();
  const colors = useThemeStore((state) => state.colors);
  const { analysis } = useTargetAnalysis();
  const { issues } = useSetupIssues();
  const targetTenths = useProfileStore(
    (state) => state.profile?.targetTenths ?? null,
  );

  if (targetTenths === null || !analysis) {
    return (
      <Text style={[Type.body, styles.center, { color: colors.textSecondary }]}>
        {t("onboarding.done.text")}
      </Text>
    );
  }
  const grade = formatGrade(targetTenths, locale);
  // A wrong setup (an exam subject at the wrong level) blocks every pass:
  // the way to the goal can only be named once the banner below is done.
  if (issues.some((issue) => issue.severity === "error")) {
    return (
      <Text style={[Type.body, styles.center, { color: colors.textSecondary }]}>
        {t("onboarding.done.fixFirst", { grade })}
      </Text>
    );
  }
  if (analysis.reachable === false) {
    return (
      <Text style={[Type.body, styles.center, { color: colors.textSecondary }]}>
        {t("onboarding.done.needUnreachable", { grade })}
      </Text>
    );
  }
  if (analysis.requiredAverageOpen === null) {
    return (
      <Text style={[Type.body, styles.center, { color: colors.textSecondary }]}>
        {t("home.goal.noOpen")}
      </Text>
    );
  }
  return (
    <View style={styles.need} accessible>
      <Text style={[Type.headline, styles.center, { color: colors.text }]}>
        {t(
          analysis.missingPoints === 0
            ? "onboarding.done.keepLabel"
            : "onboarding.done.needLabel",
          { grade },
        )}
      </Text>
      <Text
        maxFontSizeMultiplier={FontScale.display}
        style={[NumberType.display, styles.center, { color: colors.accent }]}
      >
        {t("onboarding.done.needValue", {
          points: analysis.requiredAverageOpen,
        })}
      </Text>
      <Text
        style={[Type.subhead, styles.center, { color: colors.textSecondary }]}
      >
        {t("onboarding.done.needText")}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  result: {
    gap: 16,
  },
  need: {
    gap: 2,
    paddingHorizontal: 8,
  },
  center: {
    textAlign: "center",
  },
});
