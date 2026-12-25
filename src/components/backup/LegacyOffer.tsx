// "Deine Noten aus AbiSax sind da" on the onboarding start page after the
// update from AbiSax 1.x: what was found, the Abitur year (the old app did
// not know it), take over or start fresh.

import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { History } from "lucide-react-native";

import { Button } from "@components/common/Button";
import { Card } from "@components/common/Card";
import { showError, showSuccess } from "@components/setup";
import { Icon, SegmentedControl } from "@components/ui";
import { Type } from "@constants/typography";
import { ABITUR_YEARS, LATEST_ABITUR_YEAR } from "@hooks/useSetupDraft";
import { useTranslation } from "@locales/index";
import { takeOverLegacy } from "@services/legacy/takeOver";
import { useLegacyImport } from "@stores/legacyImportStore";
import { useThemeStore } from "@stores/themeStore";

/** Guessed year within the years this app calculates. */
const startYear = (guess: number | null): number =>
  Math.min(Math.max(guess ?? 0, ABITUR_YEARS[0]), LATEST_ABITUR_YEAR);

/** Something to offer on the start page? */
export const useHasLegacyOffer = (): boolean =>
  useLegacyImport((state) => state.found !== null && state.answer === null);

export function LegacyOffer({ onTaken }: { onTaken: () => void }) {
  const { t } = useTranslation();
  const colors = useThemeStore((state) => state.colors);
  const summary = useLegacyImport((state) => state.found?.summary);
  const setAnswer = useLegacyImport((state) => state.setAnswer);
  const [year, setYear] = useState(() =>
    startYear(summary?.abiturYear ?? null),
  );
  const [taking, setTaking] = useState(false);
  if (!summary) return null;

  const take = async () => {
    setTaking(true);
    try {
      await takeOverLegacy(year);
      showSuccess(t("legacyImport.done"));
      onTaken();
    } catch (error) {
      showError(t("legacyImport.failed"), error);
      setTaking(false);
    }
  };

  const decline = () => {
    setAnswer("declined");
    showSuccess(t("legacyImport.declined"), t("legacyImport.declinedText"));
  };

  return (
    <Card padding="medium" accessibilityRole="summary" style={styles.card}>
      <View style={styles.header}>
        <Icon icon={History} size={24} color={colors.text} />
        <Text style={[Type.headline, styles.flex, { color: colors.text }]}>
          {t("legacyImport.title")}
        </Text>
      </View>
      <Text style={[Type.subhead, { color: colors.textSecondary }]}>
        {t("legacyImport.contents", {
          subjects: summary.subjects,
          grades: summary.grades,
          results: summary.results,
        })}
      </Text>
      <View style={styles.year}>
        <Text style={[Type.subhead, { color: colors.text }]}>
          {t("legacyImport.year")}
        </Text>
        <SegmentedControl
          accessibilityLabel={t("legacyImport.year")}
          options={ABITUR_YEARS.map((value) => ({
            value,
            label:
              value === LATEST_ABITUR_YEAR
                ? t("onboarding.year.from", { year: value })
                : String(value),
          }))}
          value={year}
          onChange={setYear}
        />
      </View>
      <View style={styles.actions}>
        <Button
          title={t("legacyImport.take")}
          onPress={() => void take()}
          loading={taking}
          fullWidth
        />
        <Button
          title={t("legacyImport.decline")}
          onPress={decline}
          variant="ghost"
          disabled={taking}
          fullWidth
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  year: {
    gap: 8,
  },
  actions: {
    gap: 4,
  },
});
