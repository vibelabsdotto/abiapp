// Shown once before the welcome when the student updated from AbiSax 1.x:
// the old grades did not move over, the new app starts empty. One screen,
// one button; which devices see it decides services/legacy/abisax.

import React, { useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Map, Target, UserX, type LucideIcon } from "lucide-react-native";

import { Button } from "@components/common/Button";
import { ArchGauge, Icon } from "@components/ui";
import { Type } from "@constants/typography";
import { useTranslation } from "@locales/index";
import { ANALYTICS_EVENTS, track } from "@services/analytics/appEvents";
import { useThemeStore } from "@stores/themeStore";

const POINTS: { icon: LucideIcon; key: string }[] = [
  { icon: Map, key: "onboarding.abisax.states" },
  { icon: Target, key: "onboarding.abisax.goal" },
  { icon: UserX, key: "onboarding.abisax.account" },
];

export const AbiSaxNotice = ({ onContinue }: { onContinue: () => void }) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    track(ANALYTICS_EVENTS.abisaxNoticeShown);
  }, []);

  return (
    <View
      style={[
        styles.flex,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        alwaysBounceVertical={false}
      >
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={styles.mark}
        >
          <ArchGauge
            width={112}
            progress={1}
            strokeRatio={0.14}
            legRatio={0.42}
            fill="dashed"
            contourWidth={1.5}
            color={colors.textTertiary}
            trackColor="transparent"
            surfaceColor="transparent"
            animated={false}
          />
        </View>
        <Text
          accessibilityRole="header"
          style={[Type.title1, styles.center, { color: colors.text }]}
        >
          {t("onboarding.abisax.title")}
        </Text>
        <Text
          style={[Type.body, styles.center, { color: colors.textSecondary }]}
        >
          {t("onboarding.abisax.message")}
        </Text>
        <View style={styles.points}>
          {POINTS.map(({ icon, key }) => (
            <View key={key} style={styles.point}>
              <Icon icon={icon} size={20} color={colors.textSecondary} />
              <Text style={[Type.body, styles.flex, { color: colors.text }]}>
                {t(key)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        <Button
          title={t("onboarding.abisax.continue")}
          onPress={() => {
            track(ANALYTICS_EVENTS.abisaxNoticeContinued);
            onContinue();
          }}
          size="large"
          fullWidth
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 24,
    gap: 12,
  },
  mark: {
    alignItems: "center",
    marginBottom: 12,
  },
  center: {
    textAlign: "center",
  },
  points: {
    marginTop: 20,
    gap: 14,
  },
  point: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
  },
});
