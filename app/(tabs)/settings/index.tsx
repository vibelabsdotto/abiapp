// Settings tab: profile and setup flows, goal, appearance, cloud backup,
// data (backup file, import, usage statistics, delete all), feedback, clipping ("Mitmachen"), about and, in dev
// builds, developer tools.
// Every menu carries SF Symbols (NativeMenu adapter); destructive actions
// ask natively first.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Linking, StyleSheet, Switch, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import * as Application from "expo-application";
import {
  ArrowUpWideNarrow,
  Banknote,
  BookOpenText,
  Calendar,
  ChartNoAxesColumn,
  ChartPie,
  CodeXml,
  Download,
  FileText,
  GraduationCap,
  Hand,
  History,
  Info,
  Languages,
  Lightbulb,
  ListOrdered,
  Map as MapIcon,
  Palette,
  RotateCcw,
  Scale,
  ScrollText,
  Share2,
  Star,
  SunMoon,
  Target,
  Trash2,
  Upload,
  WandSparkles,
} from "lucide-react-native";

import { CloudBackupSection, confirmDeleteAllFinal } from "@components/backup";
import {
  NativeMenu,
  type NativeMenuAction,
} from "@components/common/NativeMenu";
import { ScreenLayout } from "@components/common/ScreenLayout";
import { AccentPicker } from "@components/settings/AccentPicker";
import { SettingsIcon } from "@components/settings/SettingsIcon";
import type { MenuSymbol } from "@constants/menuIcons";
import {
  ExamWeightRow,
  confirmAsync,
  elevatedPlural,
  importBackupInteractive,
  isProvisional,
  shortLabel,
  showError,
  showSuccess,
} from "@components/setup";
import {
  Chip,
  IssueBanner,
  ListRow,
  PickerValue,
  Section,
  formatGrade,
} from "@components/ui";
import { isFeaturamaConfigured } from "@constants/config";
import { listStates } from "@domain/index";
import type { StateCode } from "@domain/model";
import { useSetupIssues } from "@hooks/useEvaluation";
import {
  examVariantOf,
  rulesetVersionLabel,
  useRuleset,
} from "@hooks/useRuleset";
import { usePastProgress } from "@hooks/usePastResults";
import { useProfileDraft } from "@hooks/useSetupDraft";
import { setupFix } from "@components/overview/data";
import { useTranslation } from "@locales/index";
import { deleteAllData, exportBackup } from "@services/backup/backupService";
import {
  ANALYTICS_EVENTS,
  isAnalyticsEnabled,
  setAnalyticsEnabled,
  track,
  trackClippingShown,
} from "@services/analytics/appEvents";
import { clippingUrl } from "@services/clipping/clipping";
import { requestStoreReview } from "@services/engagement/storeReview";
import { presentPrompt } from "@components/engagement/prompts";
import { resetEngagementSession } from "@hooks/useEngagementPrompts";
import { afterDeleteAll } from "@services/cloudBackup/cloudSync";
import { useCourseStore } from "@stores/courseStore";
import { componentNeedsSubject } from "@stores/domainAccess";
import { useLanguageStore } from "@stores/languageStore";
import { usePreferencesStore } from "@stores/preferencesStore";
import { useProfileStore } from "@stores/profileStore";
import { useThemeStore } from "@stores/themeStore";
import { ThemeMode, type LanguageMode } from "@apptypes/enums";

const GITHUB_URL = "https://github.com/vibelabsdotto/abiapp";
const PRIVACY_URL = "https://abi-app.io/datenschutz";
const IMPRINT_URL = "https://vibelabs.to/de/imprint";

const THEME_ICONS: Record<ThemeMode, MenuSymbol> = {
  [ThemeMode.System]: "circle.lefthalf.filled",
  [ThemeMode.Light]: "sun.max",
  [ThemeMode.Dark]: "moon",
};

const THEME_LABEL_KEYS: Record<ThemeMode, string> = {
  [ThemeMode.System]: "settings.themeSystem",
  [ThemeMode.Light]: "settings.themeLight",
  [ThemeMode.Dark]: "settings.themeDark",
};

const LANGUAGE_ICONS: Record<LanguageMode, MenuSymbol> = {
  system: "globe",
  de: "d.circle",
  en: "e.circle",
};

const LANGUAGE_LABEL_KEYS: Record<LanguageMode, string> = {
  system: "settings.languageSystem",
  de: "settings.languageGerman",
  en: "settings.languageEnglish",
};

const isThemeMode = (id: string): id is ThemeMode =>
  (Object.values(ThemeMode) as string[]).includes(id);

const isLanguageMode = (id: string): id is LanguageMode =>
  id === "system" || id === "de" || id === "en";

export default function SettingsScreen() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const colors = useThemeStore((state) => state.colors);
  const themeMode = useThemeStore((state) => state.themeMode);
  const setThemeMode = useThemeStore((state) => state.setThemeMode);
  const languageMode = useLanguageStore((state) => state.languageMode);
  const setLanguageMode = useLanguageStore((state) => state.setLanguageMode);
  const profile = useProfileStore((state) => state.profile);
  const subjects = useCourseStore((state) => state.subjects);
  const { ruleset } = useRuleset();
  const { issues } = useSetupIssues();
  const past = usePastProgress();
  const [usageStats, setUsageStats] = useState(isAnalyticsEnabled);

  const states = useMemo(() => listStates(), []);
  const stateName =
    states.find((state) => state.code === profile?.state)?.name ?? "–";

  const variant =
    ruleset?.examVariants.find((item) => item.id === profile?.examVariantId) ??
    null;
  const required = examVariantOf(
    ruleset,
    profile?.examVariantId,
  )?.components.filter(componentNeedsSubject);
  const examCount = subjects.filter((subject) =>
    required?.some((component) => component.slot === subject.examSlot),
  ).length;
  const elevated = subjects.filter((subject) => subject.level === "elevated");

  // Setup problems (wrong LK count, exam subjects) link to their flow.
  const setupIssue = issues.find(
    (issue) =>
      issue.severity !== "info" &&
      (issue.code.startsWith("setup.") || issue.code.startsWith("exam.")),
  );

  const themeActions: NativeMenuAction[] = Object.values(ThemeMode).map(
    (mode) => ({
      id: mode,
      title: t(THEME_LABEL_KEYS[mode]),
      image: THEME_ICONS[mode],
      state: mode === themeMode ? "on" : "off",
    }),
  );

  const languageActions: NativeMenuAction[] = (
    ["system", "de", "en"] as const
  ).map((mode) => ({
    id: mode,
    title: t(LANGUAGE_LABEL_KEYS[mode]),
    image: LANGUAGE_ICONS[mode],
    state: mode === languageMode ? "on" : "off",
  }));

  const demoActions = useMemo<NativeMenuAction[]>(
    () =>
      states.map((state) => ({
        id: state.code,
        title: state.name,
        image: "mappin.and.ellipse",
        state: state.code === profile?.state ? "on" : "off",
      })),
    [profile?.state, states],
  );

  useEffect(() => {
    trackClippingShown("settings");
  }, []);

  const openProfile = useCallback(() => {
    useProfileDraft.getState().initFrom(useProfileStore.getState().profile);
    router.push("/setup/profile");
  }, [router]);

  const open = useCallback((href: Href) => router.push(href), [router]);

  const openUrl = useCallback(
    async (url: string) => {
      try {
        await Linking.openURL(url);
      } catch (error) {
        showError(t("settings.linkFailed"), error);
      }
    },
    [t],
  );

  const handleUsageStats = (enabled: boolean) => {
    setUsageStats(enabled);
    void setAnalyticsEnabled(enabled);
  };

  const openClipping = () => {
    track(ANALYTICS_EVENTS.clippingOpened, { placement: "settings" });
    void openUrl(clippingUrl("settings"));
  };

  const handleExport = async () => {
    try {
      await exportBackup();
    } catch (error) {
      showError(t("settings.exportFailed"), error);
    }
  };

  const handleImport = () => importBackupInteractive(locale);

  const handleDeleteAll = async () => {
    const first = await confirmAsync({
      title: t("settings.deleteTitle"),
      message: t("settings.deleteMessage"),
      confirm: t("settings.deleteConfirm"),
      destructive: true,
    });
    if (!first) return;
    const second = await confirmDeleteAllFinal();
    if (!second) return;
    try {
      await deleteAllData();
      await afterDeleteAll(second.deleteCloud);
      useProfileDraft.getState().reset();
      showSuccess(t("settings.deleteDone"));
    } catch (error) {
      showError(t("settings.deleteAll"), error);
    }
  };

  const handleRate = () => {
    usePreferencesStore.getState().markRatingRequested();
    requestStoreReview().catch((error: unknown) =>
      showError(t("settings.linkFailed"), error),
    );
  };

  const handleResetEngagement = () => {
    usePreferencesStore.getState().resetEngagement();
    resetEngagementSession();
    showSuccess(t("engagement.dev.resetDone"));
  };

  // Development builds only; release bundles drop the demo module.
  const handleSeed = __DEV__
    ? async (code: string) => {
        const state = states.find((item) => item.code === code);
        if (!state) return;
        try {
          const { seedDemoData } = await import("@services/demo/demoData");
          await seedDemoData({
            state: state.code as StateCode,
            abiturYear: profile?.abiturYear ?? 2027,
          });
          showSuccess(t("settings.seedDemoDone", { state: state.name }));
        } catch (error) {
          showError(t("settings.seedDemoFailed"), error);
        }
      }
    : undefined;

  const handleResetOnboarding = async () => {
    try {
      await useProfileStore.getState().resetOnboarding();
    } catch (error) {
      showError(t("settings.resetOnboarding"), error);
    }
  };

  const version = `${Application.nativeApplicationVersion ?? "–"} (${
    Application.nativeBuildVersion ?? "–"
  })`;

  const elevatedTitle = elevatedPlural(ruleset, locale);

  return (
    <ScreenLayout contentContainerStyle={styles.content}>
      {profile ? (
        <Section title={t("settings.profile")} separatorInset={48}>
          <ListRow
            title={t("settings.state")}
            value={stateName}
            // Long names wrap at their hyphen, "Bundesland" stays whole.
            valueMaxWidth="48%"
            leading={<SettingsIcon icon={MapIcon} />}
            chevron
            onPress={openProfile}
          />
          <ListRow
            title={t("settings.abiturYear")}
            value={String(profile.abiturYear)}
            leading={<SettingsIcon icon={Calendar} />}
            chevron
            onPress={openProfile}
          />
          <ListRow
            title={t("settings.ruleset")}
            subtitle={
              ruleset ? rulesetVersionLabel(ruleset) : profile.rulesetId
            }
            badges={
              ruleset && isProvisional(ruleset) ? (
                <Chip label={t("settings.draft")} tone="warning" />
              ) : undefined
            }
            leading={<SettingsIcon icon={ScrollText} />}
            chevron
            onPress={openProfile}
          />
          {ruleset && ruleset.examVariants.length > 1 ? (
            <ListRow
              title={t("settings.examVariant")}
              subtitle={variant?.label ?? t("settings.notSet")}
              leading={<SettingsIcon icon={ListOrdered} />}
              chevron
              onPress={() => open("/setup/exams")}
            />
          ) : null}
          <ListRow
            title={t("settings.subjects")}
            value={t("settings.subjectsCount", { count: subjects.length })}
            leading={<SettingsIcon icon={BookOpenText} />}
            chevron
            onPress={() => open("/setup/subjects")}
          />
          <ListRow
            title={elevatedTitle}
            value={
              elevated.length > 0
                ? elevated.map((subject) => shortLabel(subject)).join(", ")
                : t("settings.notSet")
            }
            valueMaxWidth="55%"
            leading={<SettingsIcon icon={ArrowUpWideNarrow} />}
            chevron
            onPress={() => open("/setup/levels")}
          />
          <ListRow
            title={t("settings.exams")}
            value={t("settings.examsCount", {
              count: examCount,
              total: required?.length ?? 0,
            })}
            leading={<SettingsIcon icon={GraduationCap} />}
            chevron
            onPress={() => open("/setup/exams")}
          />
          {past.total > 0 ? (
            <ListRow
              title={t("setup.past.title")}
              value={t("settings.examsCount", {
                count: past.filled,
                total: past.total,
              })}
              leading={<SettingsIcon icon={History} />}
              chevron
              onPress={() => open("/setup/history")}
            />
          ) : null}
          <ExamWeightRow leading={<SettingsIcon icon={ChartPie} />} />
        </Section>
      ) : null}
      {setupIssue ? (
        <IssueBanner
          severity={setupIssue.severity}
          message={setupIssue.message}
          onPress={() => open(setupFix(setupIssue)?.href ?? "/setup/levels")}
        />
      ) : null}

      {profile ? (
        <Section
          title={t("settings.goal")}
          info={t("settings.goalFooter")}
          separatorInset={48}
        >
          <ListRow
            title={t("settings.goalRow")}
            value={
              profile.targetTenths !== null
                ? formatGrade(profile.targetTenths, locale)
                : t("settings.notSet")
            }
            leading={<SettingsIcon icon={Target} />}
            chevron
            onPress={() => open("/goal-editor")}
          />
        </Section>
      ) : null}

      <Section title={t("settings.appearance")} separatorInset={48}>
        <NativeMenu
          title={t("settings.chooseTheme")}
          actions={themeActions}
          onSelect={(id) => {
            if (isThemeMode(id)) setThemeMode(id);
          }}
          fullWidth
          trigger={
            <ListRow
              title={t("settings.theme")}
              accessibilityLabel={`${t("settings.theme")}, ${t(THEME_LABEL_KEYS[themeMode])}`}
              leading={<SettingsIcon icon={SunMoon} />}
              trailing={<PickerValue label={t(THEME_LABEL_KEYS[themeMode])} />}
            />
          }
        />
        <AccentPicker />
        <NativeMenu
          title={t("settings.chooseLanguage")}
          actions={languageActions}
          onSelect={(id) => {
            if (isLanguageMode(id)) setLanguageMode(id);
          }}
          fullWidth
          trigger={
            <ListRow
              title={t("settings.language")}
              accessibilityLabel={`${t("settings.language")}, ${t(LANGUAGE_LABEL_KEYS[languageMode])}`}
              leading={<SettingsIcon icon={Languages} />}
              trailing={
                <PickerValue label={t(LANGUAGE_LABEL_KEYS[languageMode])} />
              }
            />
          }
        />
      </Section>

      <CloudBackupSection />

      <Section
        title={t("settings.data")}
        info={t("settings.dataFooter")}
        separatorInset={48}
      >
        <ListRow
          title={t("settings.exportBackup")}
          leading={<SettingsIcon icon={Upload} />}
          onPress={() => void handleExport()}
        />
        <ListRow
          title={t("settings.importBackup")}
          leading={<SettingsIcon icon={Download} />}
          onPress={() => void handleImport()}
        />
        <ListRow
          title={t("settings.usageStats")}
          subtitle={t("settings.usageStatsSubtitle")}
          leading={<SettingsIcon icon={ChartNoAxesColumn} />}
          trailing={
            <Switch
              value={usageStats}
              onValueChange={handleUsageStats}
              trackColor={{ true: colors.accent }}
              accessibilityLabel={t("settings.usageStats")}
            />
          }
        />
        <ListRow
          title={t("settings.deleteAll")}
          destructive
          leading={<SettingsIcon icon={Trash2} tone="destructive" />}
          onPress={() => void handleDeleteAll()}
        />
      </Section>

      <Section title={t("settings.feedback")} separatorInset={48}>
        {isFeaturamaConfigured ? (
          <ListRow
            title={t("settings.featureRequests")}
            leading={<SettingsIcon icon={Lightbulb} />}
            chevron
            onPress={() => open("/feature-requests")}
          />
        ) : null}
        <ListRow
          title={t("settings.rate")}
          leading={<SettingsIcon icon={Star} />}
          onPress={handleRate}
        />
      </Section>

      <Section title={t("settings.join")} separatorInset={48}>
        <ListRow
          title={t("settings.clipping")}
          subtitle={t("settings.clippingSubtitle")}
          leading={<SettingsIcon icon={Banknote} />}
          chevron
          onPress={openClipping}
        />
      </Section>

      <Section title={t("settings.about")} separatorInset={48}>
        <ListRow
          title={t("settings.rulesSources")}
          leading={<SettingsIcon icon={Scale} />}
          chevron
          onPress={() => open("/rules")}
        />
        <ListRow
          title={t("settings.openSource")}
          leading={<SettingsIcon icon={CodeXml} />}
          chevron
          onPress={() => void openUrl(GITHUB_URL)}
        />
        <ListRow
          title={t("settings.privacyPolicy")}
          leading={<SettingsIcon icon={Hand} />}
          chevron
          onPress={() => void openUrl(PRIVACY_URL)}
        />
        <ListRow
          title={t("settings.imprint")}
          leading={<SettingsIcon icon={FileText} />}
          chevron
          onPress={() => void openUrl(IMPRINT_URL)}
        />
        <ListRow
          title={t("settings.version")}
          value={version}
          leading={<SettingsIcon icon={Info} />}
        />
      </Section>

      {__DEV__ ? (
        <Section
          title={t("settings.developer")}
          info={t("settings.developerFooter")}
          separatorInset={48}
        >
          <NativeMenu
            title={t("settings.seedDemoFor")}
            actions={demoActions}
            onSelect={(id) => void handleSeed?.(id)}
            fullWidth
            trigger={
              <ListRow
                title={t("settings.seedDemo")}
                leading={<SettingsIcon icon={WandSparkles} />}
                trailing={<PickerValue label={profile?.state ?? "SN"} />}
              />
            }
          />
          <ListRow
            title={t("settings.resetOnboarding")}
            leading={<SettingsIcon icon={RotateCcw} />}
            onPress={() => void handleResetOnboarding()}
          />
          <ListRow
            title={t("engagement.dev.rating")}
            leading={<SettingsIcon icon={Star} />}
            onPress={() => presentPrompt("rating")}
          />
          <ListRow
            title={t("engagement.dev.recommend")}
            leading={<SettingsIcon icon={Share2} />}
            onPress={() => presentPrompt("recommend")}
          />
          <ListRow
            title={t("engagement.dev.clipping")}
            leading={<SettingsIcon icon={Banknote} />}
            onPress={() => presentPrompt("clipping")}
          />
          <ListRow
            title={t("engagement.dev.reset")}
            leading={<SettingsIcon icon={RotateCcw} />}
            onPress={handleResetEngagement}
          />
          <ListRow
            title={t("settings.designGallery")}
            leading={<SettingsIcon icon={Palette} />}
            chevron
            onPress={() => open("/dev-gallery")}
          />
        </Section>
      ) : null}

      <View style={styles.footer}>
        <Text style={[styles.footnote, { color: colors.textSecondary }]}>
          {t("settings.disclaimer")}
        </Text>
        <Text style={[styles.footnote, { color: colors.textTertiary }]}>
          {t("settings.privacy")}
        </Text>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  footer: {
    gap: 4,
    paddingHorizontal: 16,
  },
  footnote: {
    fontSize: 13,
    textAlign: "center",
  },
});
