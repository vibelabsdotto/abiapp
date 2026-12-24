// Everything that was set up, on the last onboarding step. Each row opens
// its step again and comes back here; the Klausuranteil is a menu on the
// row itself. What is still open or wrong stands above it as a banner that
// leads to the place to fix it.

import React, { useMemo } from "react";
import { useRouter } from "expo-router";

import {
  ExamWeightRow,
  ProvisionalBanner,
  compactName,
  elevatedPlural,
} from "@components/setup";
import {
  isMissingSubjectIssue,
  setupFix,
  type SetupFix,
} from "@components/overview/data";
import { IssueBanner, ListRow, Section, formatGrade } from "@components/ui";
import type { Issue } from "@domain/model";
import { useEvaluation, useSetupIssues } from "@hooks/useEvaluation";
import { usePastProgress } from "@hooks/usePastResults";
import {
  examVariantOf,
  rulesetVersionLabel,
  useRuleset,
} from "@hooks/useRuleset";
import { useProfileDraft } from "@hooks/useSetupDraft";
import { useTranslation } from "@locales/index";
import { useCourseStore } from "@stores/courseStore";
import { componentNeedsSubject } from "@stores/domainAccess";
import { useProfileStore } from "@stores/profileStore";
import { useThemeStore } from "@stores/themeStore";
import { ThemeMode } from "@apptypes/enums";
import type { OnboardingPlace } from "@utils/onboardingStory";

import { hrefOf } from "./steps";

const THEME_KEYS: Record<ThemeMode, string> = {
  [ThemeMode.System]: "settings.themeSystem",
  [ThemeMode.Light]: "settings.themeLight",
  [ThemeMode.Dark]: "settings.themeDark",
};

const useEdit = () => {
  const router = useRouter();
  return (place: OnboardingPlace) => () => {
    // State and year start from what is saved, not from a choice that was
    // left without "Übernehmen".
    useProfileDraft.getState().initFrom(useProfileStore.getState().profile);
    router.push(hrefOf(place, true));
  };
};

/** Exam subjects of the chosen variant: assigned and needed. */
const useExamSubjects = () => {
  const profile = useProfileStore((state) => state.profile);
  const subjects = useCourseStore((state) => state.subjects);
  const { ruleset } = useRuleset();
  return useMemo(() => {
    const required =
      examVariantOf(ruleset, profile?.examVariantId)?.components.filter(
        componentNeedsSubject,
      ).length ?? 0;
    const assigned = subjects
      .filter((subject) => subject.examSlot)
      .sort((a, b) => (a.examSlot ?? "").localeCompare(b.examSlot ?? ""));
    return { assigned, required };
  }, [profile, ruleset, subjects]);
};

/** Open or wrong parts of the setup, each leading to its step. */
export const OnboardingIssues = () => {
  const { t } = useTranslation();
  const edit = useEdit();
  const { ruleset } = useRuleset();
  const { evaluation } = useEvaluation();
  const { issues } = useSetupIssues();
  const { assigned, required } = useExamSubjects();

  // A mandatory inclusion without a matching subject (BY W-Seminar, art or
  // music): say it now, not only later on the overview.
  const missing = (evaluation?.issues ?? []).filter(isMissingSubjectIssue);
  const wrong = (href: SetupFix["href"]): Issue | undefined =>
    issues.find(
      (issue) => issue.severity !== "info" && setupFix(issue)?.href === href,
    );
  const subjects = wrong("/setup/subjects");
  const levels = wrong("/setup/levels");
  const exams = wrong("/setup/exams");
  const examsOpen = required === 0 || assigned.length < required;

  if (!ruleset) return null;
  const addSubject = t("onboarding.done.addSubject");
  const banners: { issue: Issue; title?: string; place: OnboardingPlace }[] = [
    ...[...missing, subjects].map((issue) => ({
      issue,
      title: addSubject,
      place: "subjects" as const,
    })),
    { issue: levels, place: "levels" as const },
    { issue: exams, place: "exams" as const },
  ].filter((item): item is typeof item & { issue: Issue } => !!item.issue);
  // What blocks the calculation comes first.
  const rank = ({ issue }: { issue: Issue }) =>
    issue.severity === "error" ? 0 : 1;
  banners.sort((a, b) => rank(a) - rank(b));

  return (
    <>
      {banners.map(({ issue, title, place }, index) => (
        <IssueBanner
          key={`${issue.code}-${index}`}
          severity={issue.severity}
          title={title}
          message={issue.message}
          onPress={edit(place)}
        />
      ))}
      {!exams && examsOpen ? (
        <IssueBanner
          severity="info"
          message={t("onboarding.done.examsLater")}
          onPress={edit("exams")}
        />
      ) : null}
      <ProvisionalBanner ruleset={ruleset} />
    </>
  );
};

export const OnboardingSummary = () => {
  const { t, locale } = useTranslation();
  const edit = useEdit();
  const profile = useProfileStore((state) => state.profile);
  const subjects = useCourseStore((state) => state.subjects);
  const accent = useThemeStore((state) => state.accent);
  const themeMode = useThemeStore((state) => state.themeMode);
  const { ruleset } = useRuleset();
  const { assigned, required } = useExamSubjects();
  const past = usePastProgress();
  const elevated = subjects.filter((subject) => subject.level === "elevated");

  if (!profile || !ruleset) return null;

  return (
    <Section
      title={t("onboarding.done.summary")}
      info={t("onboarding.done.summaryInfo")}
    >
      <ListRow
        title={t("settings.goalRow")}
        value={
          profile.targetTenths !== null
            ? formatGrade(profile.targetTenths, locale)
            : t("settings.notSet")
        }
        chevron
        onPress={edit("goal")}
      />
      <ListRow
        title={t("settings.state")}
        value={ruleset.stateName}
        valueMaxWidth="60%"
        chevron
        onPress={edit("state")}
      />
      <ListRow
        title={t("settings.abiturYear")}
        subtitle={rulesetVersionLabel(ruleset)}
        value={String(profile.abiturYear)}
        chevron
        onPress={edit("year")}
      />
      <ListRow
        title={t("onboarding.done.subjects")}
        value={String(subjects.length)}
        chevron
        onPress={edit("subjects")}
      />
      <ListRow
        title={elevatedPlural(ruleset, locale)}
        subtitle={elevated.map((subject) => compactName(subject)).join(", ")}
        value={String(elevated.length)}
        chevron
        onPress={edit("levels")}
      />
      <ListRow
        title={t("settings.exams")}
        subtitle={assigned
          .map((subject) => `${subject.examSlot} ${compactName(subject)}`)
          .join(", ")}
        value={t("settings.examsCount", {
          count: assigned.length,
          total: required,
        })}
        chevron
        onPress={edit("exams")}
      />
      {past.total > 0 ? (
        <ListRow
          title={t("setup.past.title")}
          value={t("settings.examsCount", {
            count: past.filled,
            total: past.total,
          })}
          chevron
          onPress={edit("history")}
        />
      ) : null}
      <ExamWeightRow />
      <ListRow
        title={t("settings.appearance")}
        value={[
          t(`settings.accents.${accent ?? "ink"}`),
          t(THEME_KEYS[themeMode]),
        ].join(" · ")}
        valueMaxWidth="60%"
        chevron
        onPress={edit("accent")}
      />
    </Section>
  );
};
