// Onboarding: Abitur year and, as soon as it is chosen, the rules AbiApp
// calculates by for this state and year: the half-year the student is in,
// levels, both blocks and the regulation behind them, each source
// tappable. Drafts and uncertain rules say so here, not only later.
// "Weiter" creates the profile (or switches its rules) via setupActions
// and saves the goal of the first page into it.

import React, { useState } from "react";

import { Fact } from "@components/abitur/parts";
import { useOnboardingStep } from "@components/onboarding/steps";
import {
  RulesetFactsCard,
  RulesetSources,
} from "@components/rules/RulesetFacts";
import {
  OnboardingStep,
  ProvisionalBanner,
  RulesetCard,
  applyRulesChange,
  showError,
  showRulesChanged,
} from "@components/setup";
import { SegmentedControl } from "@components/ui";
import type { RulesetSummary } from "@domain/model";
import {
  ABITUR_YEARS,
  LATEST_ABITUR_YEAR,
  isProfileDraftDirty,
  resolveDraftRuleset,
  useProfileDraft,
} from "@hooks/useSetupDraft";
import { pastHalfYearsOf } from "@hooks/usePastResults";
import { useTranslation } from "@locales/index";
import { currentHalfYearOf } from "@stores/engineInput";
import { useOnboardingStory } from "@stores/onboardingStory";
import { useProfileStore } from "@stores/profileStore";
import { hasStartedQualification } from "@utils/pastHalfYears";

export default function OnboardingYearScreen() {
  const { t } = useTranslation();
  const { editing, progress, nextLabel, go } = useOnboardingStep("year");
  const draft = useProfileDraft();
  const commitTarget = useOnboardingStory((story) => story.commitTarget);
  const [saving, setSaving] = useState(false);
  const { state } = draft;
  // Years after the list map onto the last entry ("ab 2031").
  const abiturYear =
    draft.abiturYear === null
      ? null
      : Math.min(draft.abiturYear, LATEST_ABITUR_YEAR);
  const ruleset = resolveDraftRuleset(draft);

  const next = async () => {
    if (!state || abiturYear === null || !ruleset) return;
    setSaving(true);
    try {
      if (isProfileDraftDirty(draft, useProfileStore.getState().profile)) {
        const result = await applyRulesChange({
          state,
          abiturYear,
          rulesetId: ruleset.id,
        });
        if (!result) return;
        // On the way through, the next steps show the consequences anyway.
        if (editing) showRulesChanged(result);
      }
      // The goal of the first page, now that the profile exists.
      if (!editing) await commitTarget();
      go("subjects");
    } catch (error) {
      showError(t("setup.saveFailed"), error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingStep
      title={t("onboarding.year.title")}
      intro={t("onboarding.year.intro")}
      {...progress}
      footerNote={abiturYear === null ? t("onboarding.year.choose") : undefined}
      primary={{
        title: nextLabel,
        disabled: !ruleset,
        loading: saving,
        onPress: () => void next(),
      }}
    >
      <SegmentedControl
        accessibilityLabel={t("settings.abiturYear")}
        options={ABITUR_YEARS.map((year) => ({
          value: year,
          label:
            year === LATEST_ABITUR_YEAR
              ? t("onboarding.year.from", { year })
              : String(year),
        }))}
        value={abiturYear}
        onChange={draft.setAbiturYear}
      />
      {abiturYear === null ? null : ruleset ? (
        <Rules ruleset={ruleset} abiturYear={abiturYear} />
      ) : (
        <RulesetCard ruleset={null} />
      )}
    </OnboardingStep>
  );
}

const Rules = ({
  ruleset,
  abiturYear,
}: {
  ruleset: RulesetSummary;
  abiturYear: number;
}) => {
  const { t } = useTranslation();
  const courses = ruleset.blockICourses;
  const profile = { rulesetId: ruleset.id, abiturYear };
  const today = new Date();
  const halfYearOn = (date: Date) => currentHalfYearOf(profile, [], date) ?? 0;
  const current = halfYearOn(today);
  const past = pastHalfYearsOf(profile, [], today).length;
  const started = hasStartedQualification(halfYearOn, today);
  const label = ruleset.halfYears[current] ?? "";

  return (
    <>
      <RulesetFactsCard ruleset={ruleset}>
        <Fact
          label={t("onboarding.year.current")}
          value={
            !started
              ? t("onboarding.year.before", { halfYear: label })
              : past === ruleset.halfYears.length
                ? t("onboarding.year.exams")
                : label
          }
        />
        {courses ? (
          <Fact
            label={t("onboarding.rules.blockI")}
            value={
              courses.min === courses.max
                ? t("onboarding.rules.blockICourses", { count: courses.min })
                : t("onboarding.rules.blockICoursesRange", courses)
            }
          />
        ) : null}
        <Fact
          label={t("onboarding.rules.blockII")}
          value={t("onboarding.rules.blockIIText")}
        />
      </RulesetFactsCard>
      <ProvisionalBanner ruleset={ruleset} />
      <RulesetSources
        ruleset={ruleset}
        title={t("onboarding.rules.basis")}
        footer={t("onboarding.rules.basisFooter")}
      />
    </>
  );
};
