// Onboarding: subjects from the state's catalog plus own subjects.

import React, { useState } from "react";

import { useKeepDraft, useKeptDraft } from "@components/onboarding/keptDraft";
import { useOnboardingStep } from "@components/onboarding/steps";
import {
  OnboardingStep,
  SubjectPicker,
  saveSubjectsDraft,
  showError,
} from "@components/setup";
import { subjectsNote, useSubjectsDraft } from "@hooks/useSetupFlows";
import { useShortHalfYear } from "@hooks/useRuleset";
import { useTranslation } from "@locales/index";
import { useCourseStore } from "@stores/courseStore";

/** German and maths are exam-relevant everywhere. */
const PRESELECT = ["de", "ma"] as const;

export default function OnboardingSubjectsScreen() {
  const { t } = useTranslation();
  const { progress, nextLabel, go } = useOnboardingStep("subjects");
  const draft = useSubjectsDraft({
    preselect: PRESELECT,
    kept: useKeptDraft("subjects"),
  });
  useKeepDraft("subjects", draft.unsaved);
  const subjects = useCourseStore((state) => state.subjects);
  const short = useShortHalfYear();
  const halfYears = draft.ruleset?.halfYears ?? [];
  const [saving, setSaving] = useState(false);

  const next = async () => {
    setSaving(true);
    try {
      if (await saveSubjectsDraft(draft)) go("levels");
    } catch (error) {
      showError(t("setup.saveFailed"), error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingStep
      title={t("onboarding.subjects.title")}
      {...progress}
      intro={t("onboarding.subjects.intro", {
        first: short(halfYears[0] ?? "", 0),
        last: short(halfYears.at(-1) ?? "", halfYears.length - 1),
      })}
      keyboardAware
      footerNote={subjectsNote(draft)}
      primary={{
        title: nextLabel,
        disabled: !draft.canSave,
        loading: saving,
        onPress: () => void next(),
      }}
    >
      {draft.ruleset ? (
        <SubjectPicker
          ruleset={draft.ruleset}
          keys={draft.keys}
          onToggleKey={draft.toggleKey}
          custom={draft.custom}
          onToggleCustom={draft.toggleCustom}
          typed={draft.typed}
          onType={draft.setTyped}
          onAddCustom={draft.addCustom}
          onRemoveCustom={draft.removeCustom}
          subjects={subjects}
          withData={draft.withData}
        />
      ) : null}
    </OnboardingStep>
  );
}
