// Explanations stay out of the way: an info icon, the text only on tap.
// InfoButton is the icon alone (next to a heading; the owner shows the
// text), InfoNote the icon with its text for places without a heading.

import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Info } from "lucide-react-native";

import { Type } from "@constants/typography";
import { useTranslation } from "@locales/index";
import { useThemeStore } from "@stores/themeStore";

import { Icon } from "./Icon";

export interface InfoButtonProps {
  open: boolean;
  onPress: () => void;
  /** What the explanation is about, for the accessibility label. */
  topic?: string;
}

export const InfoButton = ({ open, onPress, topic }: InfoButtonProps) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const action = open ? t("ui.info.hide") : t("ui.info.show");
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={topic ? `${topic}: ${action}` : action}
      accessibilityState={{ expanded: open }}
      hitSlop={12}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Icon
        icon={Info}
        size={20}
        color={open ? colors.text : colors.textSecondary}
      />
    </Pressable>
  );
};

/** The revealed explanation (fades in). */
export const InfoText = ({
  children,
  style,
}: {
  children: string;
  style?: StyleProp<ViewStyle>;
}) => {
  const colors = useThemeStore((state) => state.colors);
  return (
    <Animated.View entering={FadeIn.duration(160)} style={style}>
      <Text style={[Type.footnote, { color: colors.textSecondary }]}>
        {children}
      </Text>
    </Animated.View>
  );
};

export type InfoNoteProps = {
  text: string;
  style?: StyleProp<ViewStyle>;
} & (
  | {
      /** Short line that stays visible (a value, a status); icon to its right. */
      label: string;
      topic?: string;
    }
  /** Without a value the icon stands beside what the text explains. */
  | { label?: undefined; topic: string }
);

/**
 * Info icon that unfolds its text, never on its own: it stands beside its
 * `topic`, or to the right of a `label` that stays visible.
 */
export const InfoNote = ({ text, label, topic, style }: InfoNoteProps) => {
  const colors = useThemeStore((state) => state.colors);
  const [open, setOpen] = useState(false);
  if (label) {
    return (
      <View style={[styles.labelled, style]}>
        <View style={styles.labelRow}>
          <Text
            style={[
              Type.footnote,
              styles.label,
              { color: colors.textSecondary },
            ]}
          >
            {label}
          </Text>
          <InfoButton
            open={open}
            topic={topic}
            onPress={() => setOpen((value) => !value)}
          />
        </View>
        {open ? <InfoText>{text}</InfoText> : null}
      </View>
    );
  }
  return (
    <View style={[styles.labelled, style]}>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={12}
        style={({ pressed }) => [styles.topic, pressed && styles.pressed]}
      >
        <Icon
          icon={Info}
          size={20}
          color={open ? colors.text : colors.textSecondary}
        />
        <Text
          style={[
            Type.footnote,
            styles.label,
            { color: open ? colors.text : colors.textSecondary },
          ]}
        >
          {topic}
        </Text>
      </Pressable>
      {open ? <InfoText>{text}</InfoText> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.5,
  },
  topic: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  labelled: {
    gap: 6,
    paddingHorizontal: 4,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  label: {
    flex: 1,
  },
});
