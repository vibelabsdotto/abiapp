// Settings → "Noten aus AbiSax übernehmen": for students who set up afresh
// after the update and want the old data after all.

import { confirmAsync, showError, showSuccess } from "@components/setup";
import { ABITUR_YEARS } from "@hooks/useSetupDraft";
import { t } from "@locales/index";
import { takeOverLegacy } from "@services/legacy/takeOver";
import { useLegacyImport } from "@stores/legacyImportStore";
import { useProfileStore } from "@stores/profileStore";

export async function takeOverLegacyInteractive(): Promise<void> {
  const summary = useLegacyImport.getState().found?.summary;
  if (!summary) return;
  // Year and goal are already set here and stay.
  const { profile } = useProfileStore.getState();
  const confirmed = await confirmAsync({
    title: t("legacyImport.confirmTitle"),
    message: [
      t("legacyImport.contents", {
        subjects: summary.subjects,
        grades: summary.grades,
        results: summary.results,
      }),
      t("settings.importReplace"),
    ].join("\n\n"),
    confirm: t("settings.importConfirm"),
    destructive: true,
  });
  if (!confirmed) return;
  try {
    await takeOverLegacy(profile?.abiturYear ?? ABITUR_YEARS[0]);
    const store = useProfileStore.getState();
    if (profile?.targetTenths) await store.setTarget(profile.targetTenths);
    await store.completeOnboarding();
    showSuccess(t("legacyImport.done"));
  } catch (error) {
    showError(t("legacyImport.failed"), error);
  }
}
