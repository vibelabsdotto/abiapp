// Settings → Prüfungsvariante und Prüfungsfächer (same picker as onboarding).

import React, { useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";

import { ScreenLayout } from "@components/common/ScreenLayout";
import { ExamPicker, showError, showSuccess } from "@components/setup";
import { ModalHeader } from "@components/common/ModalHeader";
import { useExamsDraft } from "@hooks/useSetupFlows";
import { useEditorClose } from "@components/common/feedback";
import { useTranslation } from "@locales/index";

export default function SetupExamsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const draft = useExamsDraft();
  const { cancel, closeAfterSave, closing } = useEditorClose(draft.dirty);
  const [saving, setSaving] = useState(false);

  const save = async (confirmed = false) => {
    if (!confirmed && draft.lostResults.length > 0) {
      Alert.alert(
        t("setup.exams.lostTitle"),
        t("setup.exams.lostMessage", {
          subjects: draft.lostResults.join(", "),
        }),
        [
          { text: t("editor.cancel"), style: "cancel" },
          {
            text: t("setup.exams.lostConfirm"),
            style: "destructive",
            onPress: () => void save(true),
          },
        ],
      );
      return;
    }
    setSaving(true);
    try {
      await draft.save();
      showSuccess(t("setup.saved", { title: t("settings.exams") }));
      closeAfterSave();
    } catch (error) {
      showError(t("setup.saveFailed"), error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ModalHeader
        title={t("settings.exams")}
        onCancel={cancel}
        onSave={() => void save()}
        saveDisabled={!draft.dirty || !draft.canSave || saving || closing}
      />
      <ScreenLayout>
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
            onOpenLevels={() => router.push("/setup/levels")}
          />
        ) : null}
      </ScreenLayout>
    </>
  );
}
