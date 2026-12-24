// "Bisherige Halbjahre": the grid subject x finished half-year and the
// keypad that fills it. One tap per result: the keypad writes into the
// marked cell and the mark moves on, one report card after the other.

import React, { useEffect, useRef } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import * as Haptics from "expo-haptics";

import { pointsPalette, pointsTier } from "@components/ui/points";
import { spokenPoints } from "@components/ui/spokenPoints";
import { SubjectAvatar } from "@components/ui";
import { FontScale, NumberType, Radius, Type } from "@constants/typography";
import type { usePastResults } from "@hooks/usePastResults";
import { useShortHalfYear } from "@hooks/useRuleset";
import { useTranslation } from "@locales/index";
import { useThemeStore } from "@stores/themeStore";
import { sameCell, type PastCell, type PastValue } from "@utils/pastHalfYears";

type PastResults = ReturnType<typeof usePastResults>;

const KEY_ROWS: readonly (readonly number[])[] = [
  [15, 14, 13, 12, 11, 10],
  [9, 8, 7, 6, 5, 4],
  [3, 2, 1, 0],
];

const useCellLabel = (draft: PastResults) => {
  const short = useShortHalfYear();
  const column = (halfYear: number) =>
    short(draft.ruleset?.halfYears[halfYear] ?? "", halfYear);
  const subject = ({ subjectId }: PastCell) =>
    draft.subjects.find((item) => item.id === subjectId)?.name ?? "";
  const cell = (item: PastCell) =>
    `${subject(item)} · ${draft.ruleset?.halfYears[item.halfYear] ?? ""}`;
  return { column, subject, cell };
};

export const PastResultsGrid = ({
  draft,
  scrollRef,
  topInset,
}: {
  draft: PastResults;
  /** The page's scroll view: keeps the marked cell in sight. */
  scrollRef: React.RefObject<ScrollViewInstance | null>;
  /** Height of a transparent header over the scroll view. */
  topInset: number;
}) => {
  const colors = useThemeStore((state) => state.colors);
  const label = useCellLabel(draft);
  const { active, setActive, valueOf } = draft;
  const gridY = useRef(0);
  const rows = useRef(new Map<string, number>());

  // Four report cards: narrower cells and no icon, so names stay readable.
  const dense = draft.halfYears.length > 3;

  const follow = (animated: boolean) => {
    const row = active ? rows.current.get(active.subjectId) : undefined;
    if (row === undefined) return;
    // One row above stays visible, so the order remains readable.
    scrollRef.current?.scrollTo({
      y: Math.max(-topInset, gridY.current + row - ROW_HEIGHT - topInset),
      animated,
    });
  };
  const followed = useRef(active);
  useEffect(() => {
    if (followed.current === active) return;
    followed.current = active;
    follow(true);
  });
  // A half-filled page opens at its first gap, a fresh one at its heading.
  const opened = useRef(false);
  const open = () => {
    if (opened.current) return;
    opened.current = true;
    const row = draft.subjects.findIndex(
      (subject) => subject.id === active?.subjectId,
    );
    if (row >= 4) requestAnimationFrame(() => follow(false));
  };

  return (
    <View
      style={[styles.grid, { backgroundColor: colors.card }]}
      onLayout={(event) => {
        gridY.current = event.nativeEvent.layout.y;
        open();
      }}
    >
      <View style={styles.head}>
        <View style={styles.flex} />
        {draft.halfYears.map((halfYear) => (
          <Text
            key={halfYear}
            maxFontSizeMultiplier={FontScale.grid}
            numberOfLines={1}
            style={[
              Type.footnote,
              styles.column,
              dense && styles.dense,
              { color: colors.textSecondary },
            ]}
          >
            {label.column(halfYear)}
          </Text>
        ))}
      </View>
      {draft.subjects.map((subject) => (
        <View
          key={subject.id}
          style={styles.row}
          onLayout={(event) => {
            rows.current.set(subject.id, event.nativeEvent.layout.y);
          }}
        >
          {dense ? null : (
            <SubjectAvatar
              catalogKey={subject.catalogKey}
              name={subject.name}
              tags={subject.tags}
              color={subject.color}
              size={30}
            />
          )}
          <Text
            maxFontSizeMultiplier={FontScale.grid}
            numberOfLines={2}
            android_hyphenationFrequency="normal"
            style={[
              Type.callout,
              dense ? styles.nameDense : styles.name,
              { color: colors.text },
            ]}
          >
            {subject.name}
          </Text>
          {draft.halfYears.map((halfYear) => {
            const cell = { subjectId: subject.id, halfYear };
            return (
              <Cell
                key={halfYear}
                value={valueOf(cell)}
                active={sameCell(cell, active)}
                dense={dense}
                label={label.cell(cell)}
                onPress={() => setActive(cell)}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
};

const Cell = ({
  value,
  active,
  dense,
  label,
  onPress,
}: {
  value: PastValue;
  active: boolean;
  dense: boolean;
  label: string;
  onPress: () => void;
}) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const { points, taken } = value;
  const palette = pointsPalette(colors, pointsTier(points));
  const spoken = !taken
    ? t("setup.past.notTaken")
    : points === null
      ? t("setup.past.empty")
      : spokenPoints(points);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${spoken}`}
      accessibilityState={{ selected: active }}
      style={[styles.cell, dense && styles.dense]}
    >
      <View
        style={[
          styles.box,
          dense && styles.boxDense,
          {
            backgroundColor:
              points === null ? colors.background : palette.solid,
            borderColor: active
              ? colors.accent
              : points === null && taken
                ? colors.separator
                : "transparent",
          },
          !taken && !active && styles.bare,
        ]}
      >
        <Text
          maxFontSizeMultiplier={FontScale.grid}
          style={[
            NumberType.badge,
            {
              color: points === null ? colors.textSecondary : palette.onSolid,
            },
          ]}
        >
          {!taken ? "–" : (points ?? "")}
        </Text>
      </View>
    </Pressable>
  );
};

export const PastResultsKeypad = ({ draft }: { draft: PastResults }) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const label = useCellLabel(draft);
  const { active, enter, clear, valueOf } = draft;
  const title = active ? label.cell(active) : t("setup.past.complete");
  const value = active ? valueOf(active) : null;
  const canClear = value !== null && (value.points !== null || !value.taken);

  const press = (next: PastValue) => {
    void Haptics.selectionAsync();
    enter(next);
  };

  return (
    <View style={styles.keypad}>
      <View style={styles.keypadHead}>
        <View
          style={styles.cellName}
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={title}
        >
          <Text
            maxFontSizeMultiplier={FontScale.grid}
            numberOfLines={1}
            style={[Type.headline, styles.shrink, { color: colors.text }]}
          >
            {active ? label.subject(active) : title}
          </Text>
          {active ? (
            // Never cut off: the column heads may be scrolled out of sight.
            <Text
              maxFontSizeMultiplier={FontScale.grid}
              style={[Type.headline, { color: colors.text }]}
            >
              {` · ${label.column(active.halfYear)}`}
            </Text>
          ) : null}
        </View>
        {canClear ? (
          <Pressable
            onPress={clear}
            accessibilityRole="button"
            hitSlop={12}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text
              maxFontSizeMultiplier={FontScale.grid}
              style={[Type.subhead, styles.clear, { color: colors.accent }]}
            >
              {t("setup.past.clear")}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {KEY_ROWS.map((row) => (
        <View key={row[0]} style={styles.keys}>
          {row.map((points) => (
            <Key
              key={points}
              title={String(points)}
              label={spokenPoints(points)}
              color={pointsPalette(colors, pointsTier(points)).text}
              selected={value?.points === points}
              disabled={!active}
              onPress={() => press({ points, taken: true })}
            />
          ))}
          {row.includes(0) ? (
            <Key
              title={t("setup.past.notTaken")}
              label={t("setup.past.notTaken")}
              color={colors.text}
              selected={value?.taken === false}
              disabled={!active}
              wide
              onPress={() => press({ points: null, taken: false })}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
};

const Key = ({
  title,
  label,
  color,
  selected,
  disabled,
  wide = false,
  onPress,
}: {
  title: string;
  label: string;
  color: string;
  selected: boolean;
  disabled: boolean;
  wide?: boolean;
  onPress: () => void;
}) => {
  const colors = useThemeStore((state) => state.colors);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.key,
        wide && styles.keyWide,
        { backgroundColor: selected ? colors.accent : colors.fill },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        maxFontSizeMultiplier={FontScale.grid}
        numberOfLines={1}
        adjustsFontSizeToFit={wide}
        style={[
          wide ? Type.subhead : NumberType.value,
          { color: selected ? colors.accentForeground : color },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
};

const ROW_HEIGHT = 48;
const CELL_WIDTH = 54;

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  cellName: {
    flex: 1,
    flexDirection: "row",
  },
  grid: {
    borderRadius: Radius.card,
    borderCurve: "continuous",
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 8,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
  },
  column: {
    width: CELL_WIDTH,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: ROW_HEIGHT,
  },
  name: {
    flex: 1,
    marginHorizontal: 10,
  },
  nameDense: {
    flex: 1,
    marginRight: 6,
  },
  cell: {
    width: CELL_WIDTH,
    minHeight: ROW_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  box: {
    width: 46,
    minHeight: 36,
    borderRadius: Radius.badge,
    borderCurve: "continuous",
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  boxDense: {
    width: 40,
  },
  dense: {
    width: 47,
  },
  bare: {
    backgroundColor: "transparent",
  },
  keypad: {
    gap: 6,
    marginBottom: 8,
  },
  keypadHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 24,
    marginBottom: 2,
  },
  clear: {
    fontWeight: "600",
  },
  keys: {
    flexDirection: "row",
    gap: 6,
  },
  key: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.control,
    borderCurve: "continuous",
    paddingHorizontal: 4,
  },
  keyWide: {
    flexGrow: 2,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.45,
  },
});
