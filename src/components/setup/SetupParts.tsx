// Small building blocks shared by the setup pickers: code badges (state
// code, exam slot) and the onboarding step scaffold with a pinned footer
// button. Selection marks live in ListRow (`selected`).

import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AndroidKeyboardAvoider } from "@components/common/AndroidKeyboardAvoider";
import { Button } from "@components/common/Button";
import { StoryHeading } from "@components/onboarding/story/StoryHeading";
import {
  NativeMenu,
  type NativeMenuAction,
} from "@components/common/NativeMenu";
import { ProgressBar } from "@components/ui/ProgressBar";
import {
  FontScale,
  NumberType,
  Radius,
  Type,
  readableContent,
} from "@constants/typography";
import { useTranslation } from "@locales/index";
import { useThemeStore } from "@stores/themeStore";

/** Rounded square with a short code ("SN", "P1"). */
export const CodeBadge = ({
  label,
  tone = "accent",
}: {
  label: string;
  tone?: "accent" | "neutral";
}) => {
  const colors = useThemeStore((state) => state.colors);
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: tone === "accent" ? colors.accentLight : colors.fill,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={FontScale.badge}
        style={[
          NumberType.small,
          { color: tone === "accent" ? colors.accent : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
    </View>
  );
};

export const IntroText = ({ text }: { text: string }) => {
  const colors = useThemeStore((state) => state.colors);
  return (
    <Text style={[Type.body, { color: colors.textSecondary }]}>{text}</Text>
  );
};

interface FooterAction {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}

/** Primary button that opens a native menu (e.g. "In welchem Fach?"). */
interface FooterMenu {
  title: string;
  menuTitle: string;
  actions: NativeMenuAction[];
  onSelect: (id: string) => void;
  loading?: boolean;
}

interface OnboardingStepProps {
  /** Page heading, usually a question; story pages draw their own. */
  title?: string;
  /** 1-based step number; omitted on done and while editing from there. */
  step?: number;
  totalSteps?: number;
  intro?: string;
  /** Omitted on one-tap steps: choosing a row advances. */
  primary?: FooterAction;
  /** Replaces `primary` with a button that opens a native menu. */
  primaryMenu?: FooterMenu;
  secondary?: FooterAction;
  /** Pinned above the buttons (the keypad of "Bisherige Halbjahre"). */
  accessory?: React.ReactNode;
  /** Extra line above the buttons (e.g. "Wähle mindestens 5 Fächer."). */
  footerNote?: string;
  /** iOS: lift a focused text field above the keyboard. */
  keyboardAware?: boolean;
  /**
   * Story pages that change in place (question, then its scene): the bar
   * slides to the new step.
   */
  inPlace?: boolean;
  /**
   * The content fills the screen between header and footer (story scenes:
   * the stage takes the room between heading and text).
   */
  fill?: boolean;
  /**
   * With `fill`: reports the height the content has on screen, between the
   * progress head and the footer. Story scenes fit their stage into it.
   */
  onRoom?: (height: number) => void;
  /** Scroll view of the page (to bring a cell into view). */
  scrollRef?: React.Ref<ScrollViewInstance>;
  /** Quiet "Überspringen" top right in the header (story pages). */
  onSkip?: () => void;
  children: React.ReactNode;
}

/**
 * One onboarding step: native header with back, progress with its number,
 * the heading as a question, scrolling content and a pinned footer.
 * Single-choice steps without `primary` advance on the tap itself; all
 * others advance with the footer button.
 */
export const OnboardingStep = ({
  title,
  step,
  totalSteps,
  intro,
  primary,
  primaryMenu,
  secondary,
  accessory,
  footerNote,
  keyboardAware = false,
  inPlace = false,
  fill = false,
  onRoom,
  scrollRef,
  onSkip,
  children,
}: OnboardingStepProps) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const [viewport, setViewport] = useState(0);
  const [headHeight, setHeadHeight] = useState(0);
  // iOS insets the content by the header (contentInsetAdjustment): the
  // room to fill is the scroll view minus the header.
  const fillHeight = viewport - (Platform.OS === "ios" ? headerHeight : 0);
  const room =
    fill && fillHeight > 0 && headHeight > 0
      ? fillHeight -
        CONTENT_PADDING_TOP -
        CONTENT_PADDING_BOTTOM -
        headHeight -
        CONTENT_GAP
      : 0;
  useEffect(() => {
    if (room > 0) onRoom?.(room);
  }, [room, onRoom]);
  const hasFooter = Boolean(
    primary || primaryMenu || secondary || accessory || footerNote,
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: "",
          // Android drops text-only toolbar items: a header view there.
          headerRight:
            onSkip && Platform.OS === "android"
              ? () => <AndroidSkip onPress={onSkip} />
              : undefined,
        }}
      />
      {onSkip && Platform.OS === "ios" ? (
        <Stack.Toolbar placement="right" tintColor={colors.textSecondary}>
          <Stack.Toolbar.Button
            variant="plain"
            hidesSharedBackground
            tintColor={colors.textSecondary}
            style={{ color: colors.textSecondary, fontWeight: "400" }}
            onPress={onSkip}
          >
            {t("onboarding.skip")}
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      ) : null}
      <AndroidKeyboardAvoider enabled={keyboardAware}>
        <ScrollView
          ref={scrollRef}
          style={[styles.flex, { backgroundColor: colors.background }]}
          onLayout={
            fill
              ? (event) => setViewport(event.nativeEvent.layout.height)
              : undefined
          }
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets={keyboardAware}
          contentContainerStyle={[
            styles.content,
            readableContent,
            fill && fillHeight > 0 ? { minHeight: fillHeight } : null,
            // Without a footer the list runs to the bottom edge (Android
            // draws edge-to-edge; iOS adds the inset automatically).
            !hasFooter && Platform.OS === "android"
              ? { paddingBottom: insets.bottom + 24 }
              : null,
          ]}
        >
          {step !== undefined && totalSteps ? (
            <View
              style={styles.progress}
              onLayout={
                fill
                  ? (event) => setHeadHeight(event.nativeEvent.layout.height)
                  : undefined
              }
            >
              <View style={styles.bar}>
                <ProgressBar
                  value={step}
                  max={totalSteps}
                  height={4}
                  animated={inPlace}
                  accessibilityLabel={t("onboarding.step", {
                    step,
                    total: totalSteps,
                  })}
                />
              </View>
              <Text
                accessibilityElementsHidden
                importantForAccessibility="no"
                maxFontSizeMultiplier={FontScale.badge}
                style={[NumberType.small, { color: colors.textSecondary }]}
              >
                {t("onboarding.stepShort", { step, total: totalSteps })}
              </Text>
            </View>
          ) : null}
          {title ? <StoryHeading title={title} subtitle={intro} /> : null}
          {children}
        </ScrollView>
      </AndroidKeyboardAvoider>
      {hasFooter ? (
        <View
          style={[
            styles.footer,
            {
              // Android's navigation bar is a hard inset (3-button bar): keep
              // space above it instead of sitting flush on it.
              paddingBottom:
                Platform.OS === "android"
                  ? insets.bottom + 12
                  : Math.max(insets.bottom, 16),
              backgroundColor: colors.background,
              borderTopColor: colors.separator,
            },
          ]}
        >
          {accessory}
          {footerNote ? (
            <Text
              accessibilityLiveRegion="polite"
              // Under a keypad always one line: a second one would move the
              // keys between two taps and enter a wrong result.
              {...(accessory
                ? {
                    maxFontSizeMultiplier: FontScale.grid,
                    numberOfLines: 1,
                    adjustsFontSizeToFit: true,
                  }
                : null)}
              style={[
                Type.footnote,
                styles.note,
                { color: colors.textSecondary },
              ]}
            >
              {footerNote}
            </Text>
          ) : null}
          {primaryMenu ? (
            <NativeMenu
              title={primaryMenu.menuTitle}
              actions={primaryMenu.actions}
              onSelect={primaryMenu.onSelect}
              fullWidth
              trigger={
                // The native menu takes the tap; the button only draws.
                <View
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={primaryMenu.title}
                  pointerEvents="none"
                >
                  <Button
                    title={primaryMenu.title}
                    onPress={noop}
                    loading={primaryMenu.loading}
                    size="large"
                    fullWidth
                  />
                </View>
              }
            />
          ) : primary ? (
            // Never animated in: an entering animation the system drops would
            // leave the only way forward invisible.
            <Button
              title={primary.title}
              onPress={primary.onPress}
              disabled={primary.disabled}
              loading={primary.loading}
              size="large"
              fullWidth
            />
          ) : null}
          {secondary ? (
            <Button
              title={secondary.title}
              onPress={secondary.onPress}
              disabled={secondary.disabled}
              loading={secondary.loading}
              variant="ghost"
              fullWidth
            />
          ) : null}
        </View>
      ) : null}
    </>
  );
};

const noop = () => undefined;

const AndroidSkip = ({ onPress }: { onPress: () => void }) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={8}
      android_ripple={{ color: colors.ripple, borderless: false }}
      style={styles.skip}
    >
      <Text style={[Type.body, { color: colors.textSecondary }]}>
        {t("onboarding.skip")}
      </Text>
    </Pressable>
  );
};

const CONTENT_PADDING_TOP = 8;
const CONTENT_PADDING_BOTTOM = 24;
const CONTENT_GAP = 24;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  skip: {
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: CONTENT_PADDING_TOP,
    paddingBottom: CONTENT_PADDING_BOTTOM,
    gap: CONTENT_GAP,
  },
  progress: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 4,
  },
  bar: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  note: {
    textAlign: "center",
    marginBottom: 6,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: Radius.badge,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
});
