// Onboarding: exam variant and exam subjects; may be skipped.

import React, { useEffect, useRef, useState } from "react";

import { elevatedSlotDefaults } from "@components/onboarding/examDefaults";
import { useKeepDraft, useKeptDraft } from "@components/onboarding/keptDraft";
import { useOnboardingStep } from "@components/onboarding/steps";
import { ExamPicker, OnboardingStep, showError } from "@components/setup";
import { usePastHalfYears } from "@hooks/usePastResults";
import { useExamsDraft } from "@hooks/useSetupFlows";
import { useTranslation } from "@locales/index";

export default function OnboardingExamsScreen() {
  const { t } = useTranslation();
  const { progress, nextLabel, go: goTo } = useOnboardingStep("exams");
  const hasHistory = usePastHalfYears().length > 0;
  const draft = useExamsDraft(useKeptDraft("exams"));
  useKeepDraft("exams", draft.unsaved);
  const [saving, setSaving] = useState<"next" | "later" | null>(null);

  // Nothing assigned yet: put the elevated subjects into the slots that
  // need them (once on opening; emptying every slot stays possible).
  const prefilled = useRef(false);
  const { assignedCount, components, subjects, assign, restored } = draft;
  useEffect(() => {
    if (prefilled.current) return;
    prefilled.current = true;
    if (restored || assignedCount > 0) return;
    const defaults = elevatedSlotDefaults(components, subjects);
    for (const [slot, subjectId] of Object.entries(defaults)) {
      assign(slot as keyof typeof defaults, subjectId);
    }
  }, [assignedCount, components, subjects, assign, restored]);

  const go = async (mode: "next" | "later") => {
    setSaving(mode);
    try {
      // "Später" keeps the choice as it is; the summary names what is wrong.
      await draft.save();
      goTo(hasHistory ? "history" : "source");
    } catch (error) {
      showError(t("setup.saveFailed"), error);
    } finally {
      setSaving(null);
    }
  };

  const open = draft.requiredCount - draft.assignedCount;
  const blocked = draft.canContinue
    ? undefined
    : draft.canSave
      ? t("onboarding.exams.open", { count: open })
      : (draft.issues.find((issue) => issue.severity === "error")?.message ??
        t("onboarding.fixIssue"));

  return (
    <OnboardingStep
      title={t("onboarding.exams.title")}
      {...progress}
      intro={t("onboarding.exams.intro")}
      footerNote={blocked}
      primary={{
        title: nextLabel,
        disabled: !draft.canContinue,
        loading: saving === "next",
        onPress: () => void go("next"),
      }}
      // Complete: nothing left to put off.
      secondary={
        draft.canContinue && saving !== "later"
          ? undefined
          : {
              title: t("onboarding.later"),
              disabled: saving !== null,
              loading: saving === "later",
              onPress: () => void go("later"),
            }
      }
    >
      {draft.ruleset ? (
        <ExamPicker
          ruleset={draft.ruleset}
          subjects={draft.subjects}
          variantId={draft.variantId}
          onVariant={draft.setVariantId}
          components={draft.components}
          assignment={draft.assignment}
          onAssign={draft.assign}
          issues={draft.issues}
          assignedCount={draft.assignedCount}
          requiredCount={draft.requiredCount}
        />
      ) : null}
    </OnboardingStep>
  );
}
