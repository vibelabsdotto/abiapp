// Settings → Bisherige Halbjahre (same grid and keypad as onboarding).
// Every value is saved as it is typed, so there is only "Fertig".

import React, { useRef } from "react";
import {
  Platform,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ModalHeader } from "@components/common/ModalHeader";
import { ScreenLayout } from "@components/common/ScreenLayout";
import { PastResultsGrid, PastResultsKeypad } from "@components/setup";
import { readableContent } from "@constants/typography";
import { usePastResults } from "@hooks/usePastResults";
import { useTranslation } from "@locales/index";
import { useThemeStore } from "@stores/themeStore";

export default function SetupHistoryScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const colors = useThemeStore((state) => state.colors);
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const draft = usePastResults();

  return (
    <>
      <ModalHeader
        title={t("setup.past.title")}
        onDone={() => void draft.flush().then(() => router.back())}
      />
      <ScreenLayout scrollRef={scrollRef}>
        <PastResultsGrid
          draft={draft}
          scrollRef={scrollRef}
          topInset={Platform.OS === "ios" ? headerHeight : 0}
        />
      </ScreenLayout>
      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: colors.separator,
            // The root layout keeps modals above the Android navigation bar.
            paddingBottom:
              Platform.OS === "ios" ? Math.max(insets.bottom, 12) : 12,
          },
        ]}
      >
        <View style={readableContent}>
          <PastResultsKeypad draft={draft} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
