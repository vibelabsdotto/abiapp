// Row "Klausuranteil" for all subjects at once (settings, summary of the
// onboarding): how much Klausuren count in the half-year prognosis. A
// single subject keeps its own share in its detail page.

import React from "react";

import { NativeMenu } from "@components/common/NativeMenu";
import { ListRow, PickerValue } from "@components/ui";
import { examWeightChoices } from "@constants/examWeight";
import { useTranslation } from "@locales/index";
import { useCourseStore } from "@stores/courseStore";

import { showError } from "./setupUi";

export const ExamWeightRow = ({ leading }: { leading?: React.ReactNode }) => {
  const { t } = useTranslation();
  const subjects = useCourseStore((state) => state.subjects);
  const setForAll = useCourseStore((state) => state.setExamWeightForAll);
  if (subjects.length === 0) return null;

  const shares = new Set(subjects.map((subject) => subject.examWeightPercent));
  const common = shares.size === 1 ? subjects[0].examWeightPercent : null;
  const label =
    common === null
      ? t("setup.examWeight.mixed")
      : t("setup.examWeight.value", { percent: common });

  return (
    <NativeMenu
      title={t("setup.examWeight.menu")}
      actions={examWeightChoices(common).map((percent) => ({
        id: String(percent),
        title: t("subjects.menu.examWeightValue", { percent }),
        image: "square.and.pencil",
        state: percent === common ? "on" : "off",
      }))}
      onSelect={(id) => {
        setForAll(Number(id)).catch((error: unknown) =>
          showError(t("setup.saveFailed"), error),
        );
      }}
      fullWidth
      trigger={
        <ListRow
          title={t("setup.examWeight.title")}
          subtitle={t("setup.examWeight.of")}
          accessibilityLabel={`${t("setup.examWeight.title")} ${t("setup.examWeight.of")}, ${label}`}
          leading={leading}
          trailing={<PickerValue label={label} />}
        />
      }
    />
  );
};
