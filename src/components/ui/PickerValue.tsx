// Trailing value of a row that opens a native menu: the current choice and
// the up/down chevrons that say "tap to choose".

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronsUpDown } from "lucide-react-native";

import { useThemeStore } from "@stores/themeStore";
import { FontScale, Type } from "@constants/typography";

import { Icon } from "./Icon";

export const PickerValue = ({ label }: { label: string }) => {
  const colors = useThemeStore((state) => state.colors);
  return (
    <View style={styles.row}>
      <Text
        maxFontSizeMultiplier={FontScale.heading}
        style={[Type.body, styles.text, { color: colors.textSecondary }]}
        numberOfLines={1}
      >
        {label}
      </Text>
      <Icon icon={ChevronsUpDown} size={16} color={colors.textSecondary} />
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    flexShrink: 1,
  },
  text: {
    flexShrink: 1,
  },
});
