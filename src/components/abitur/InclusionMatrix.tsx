// InclusionMatrix - Block I as subjects x half-years. Counted courses sit on
// the page colour (white/black) inside the grey card, others are dimmed; a small square marks mandatory courses,
// an ink dot the student's own choice. Tap a cell: native menu Automatisch / Immer / Nie.

import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { NativeMenu, type NativeMenuAction } from "@components/common";
import { Chip, PointsBadge, formatDecimal } from "@components/ui";
import type { RulesetSummary } from "@domain/model";
import { useShortHalfYear } from "@hooks/useRuleset";
import { useTranslation } from "@locales/index";
import { useThemeStore } from "@stores/themeStore";
import { FontScale, Radius, Type } from "@constants/typography";

import { setCourseInclusion } from "./inclusionActions";
import type { Inclusion, MatrixCellData, MatrixRowData } from "./matrix";

const CELL_WIDTH = 50;
const CELL_HEIGHT = 40;

interface InclusionMatrixProps {
  rows: MatrixRowData[];
  ruleset: RulesetSummary;
}

export const InclusionMatrix = ({ rows, ruleset }: InclusionMatrixProps) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const short = useShortHalfYear();

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.headerRow}>
        <Text
          style={[
            Type.footnote,
            styles.nameColumn,
            { color: colors.textSecondary },
          ]}
        >
          {t("abitur.blockI.subject")}
        </Text>
        {ruleset.halfYears.map((label, halfYear) => (
          <Text
            key={label}
            maxFontSizeMultiplier={FontScale.chip}
            accessibilityLabel={label}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              Type.footnote,
              styles.headerCell,
              { color: colors.textSecondary },
            ]}
          >
            {short(label, halfYear)}
          </Text>
        ))}
      </View>
      {rows.map((row) => (
        <View
          key={row.subject.id}
          style={[styles.row, { borderTopColor: colors.separator }]}
        >
          <View style={[styles.nameColumn, styles.name]}>
            <Text
              maxFontSizeMultiplier={FontScale.grid}
              style={[Type.subhead, styles.nameText, { color: colors.text }]}
              numberOfLines={2}
            >
              {displayName(row.subject.name, row.subject.shortName)}
            </Text>
            {row.weight > 1 ? (
              <Chip
                label={`×${row.weight}`}
                tone="neutral"
                accessibilityLabel={t("abitur.cell.spokenWeight", {
                  weight: row.weight,
                })}
              />
            ) : null}
          </View>
          {row.cells.map((cell) => (
            <MatrixCell
              key={cell.halfYear}
              cell={cell}
              subjectName={row.subject.name}
              halfYearLabel={ruleset.halfYears[cell.halfYear] ?? ""}
            />
          ))}
        </View>
      ))}
    </View>
  );
};

/**
 * The name column is narrow: very long names (GRW in Saxony) and single
 * words that would break mid-word (Sozialwissenschaften) use the short name.
 */
const displayName = (name: string, shortName: string | null) => {
  if (!shortName) return name;
  const longestWord = Math.max(...name.split(/[\s/-]+/).map((w) => w.length));
  return name.length > 28 || longestWord > 16 ? shortName : name;
};

interface MatrixCellProps {
  cell: MatrixCellData;
  subjectName: string;
  halfYearLabel: string;
}

const MatrixCell = ({ cell, subjectName, halfYearLabel }: MatrixCellProps) => {
  const colors = useThemeStore((state) => state.colors);
  const { t, locale } = useTranslation();
  const { value, included, inclusion } = cell;

  if (!cell.taken) {
    return (
      <View
        accessible
        accessibilityLabel={`${subjectName} ${halfYearLabel}, ${t("abitur.cell.spokenNotTaken")}`}
        style={styles.cell}
      >
        <View style={[styles.notTaken, { borderColor: colors.separator }]} />
      </View>
    );
  }

  const isIncluded = included !== null;
  const mandatory = included?.mandatoryRuleId != null;
  const source = value?.source ?? "none";
  const points = value?.points ?? null;
  const valueLabel =
    points === null
      ? null
      : source === "grades" && value?.exact != null
        ? `${t("abitur.cell.points", { points: formatDecimal(value.exact, 1, locale) })} · ${t("ui.source.grades")}`
        : source === "official"
          ? t("abitur.cell.points", { points })
          : `${t("abitur.cell.points", { points })} · ${t(`ui.source.${source}`)}`;

  const menuTitle = valueLabel
    ? t("abitur.cell.menuTitle", {
        subject: subjectName,
        halfYear: halfYearLabel,
        value: valueLabel,
      })
    : t("abitur.cell.menuTitleEmpty", {
        subject: subjectName,
        halfYear: halfYearLabel,
      });

  const actions: NativeMenuAction[] = [
    {
      id: "auto",
      title: t("abitur.cell.auto"),
      subtitle: isIncluded
        ? t("abitur.cell.autoIncluded")
        : t("abitur.cell.autoExcluded"),
      image: "wand.and.stars",
      state: inclusion === "auto" ? "on" : "off",
    },
    {
      id: "include",
      title: t("abitur.cell.include"),
      image: "pin",
      state: inclusion === "include" ? "on" : "off",
    },
    {
      id: "exclude",
      title: t("abitur.cell.exclude"),
      subtitle: mandatory ? t("abitur.cell.mandatory") : undefined,
      image: "pin.slash",
      state: inclusion === "exclude" ? "on" : "off",
    },
  ];

  const handleSelect = (id: string) => {
    const next = id as Inclusion;
    if (next === inclusion) return;
    void setCourseInclusion(cell.subjectId, cell.halfYear, next);
  };

  const spoken = [
    `${subjectName} ${halfYearLabel}`,
    valueLabel ?? t("ui.noValue"),
    isIncluded
      ? t("abitur.cell.spokenIncluded")
      : t("abitur.cell.spokenNotIncluded"),
    mandatory ? t("abitur.cell.spokenMandatory") : null,
    inclusion === "include" ? t("abitur.cell.spokenManualInclude") : null,
    inclusion === "exclude" ? t("abitur.cell.spokenManualExclude") : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <NativeMenu
      title={menuTitle}
      actions={actions}
      onSelect={handleSelect}
      style={styles.cellAnchor}
      trigger={
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityHint={t("abitur.cell.hint")}
          style={[
            styles.cell,
            isIncluded && { backgroundColor: colors.background },
          ]}
        >
          <PointsBadge
            points={points}
            exact={value?.exact ?? null}
            source={source}
            size="small"
            maxFontScale={FontScale.grid}
            dimmed={!isIncluded}
          />
          {mandatory ? (
            <View
              style={[
                styles.markerRight,
                { backgroundColor: colors.textSecondary },
              ]}
            />
          ) : null}
          {inclusion !== "auto" ? (
            <View
              style={[
                styles.markerLeft,
                { backgroundColor: colors.accent, borderColor: colors.card },
              ]}
            />
          ) : null}
        </View>
      }
    />
  );
};

/** Legend under the matrix, drawn from the same pieces as the cells. */
export const MatrixLegend = () => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  return (
    <View style={styles.legend}>
      <View style={styles.legendItem}>
        <View
          style={[
            styles.legendSwatch,
            {
              backgroundColor: colors.background,
              borderColor: colors.textTertiary,
            },
          ]}
        />
        <Text style={[Type.caption1, { color: colors.textSecondary }]}>
          {t("abitur.blockI.legend.included")}
        </Text>
      </View>
      <View style={styles.legendItem}>
        <View
          style={[
            styles.markerRight,
            styles.legendMark,
            { backgroundColor: colors.textSecondary },
          ]}
        />
        <Text style={[Type.caption1, { color: colors.textSecondary }]}>
          {t("abitur.blockI.legend.mandatory")}
        </Text>
      </View>
      <View style={styles.legendItem}>
        <View
          style={[
            styles.legendPin,
            { backgroundColor: colors.accent, borderColor: colors.card },
          ]}
        />
        <Text style={[Type.caption1, { color: colors.textSecondary }]}>
          {t("abitur.blockI.legend.manual")}
        </Text>
      </View>
      <View style={styles.legendItem}>
        <PointsBadge points={11} source="official" size="mini" />
        <Text style={[Type.caption1, { color: colors.textSecondary }]}>
          {t("abitur.blockI.legend.official")}
        </Text>
      </View>
      <View style={styles.legendItem}>
        <PointsBadge points={11} exact={11.4} source="grades" size="mini" />
        <Text style={[Type.caption1, { color: colors.textSecondary }]}>
          {t("abitur.blockI.legend.prognosis")}
        </Text>
      </View>
      <View style={styles.legendItem}>
        <PointsBadge points={11} source="estimate" size="mini" />
        <Text style={[Type.caption1, { color: colors.textSecondary }]}>
          {t("abitur.blockI.legend.estimate")}
        </Text>
      </View>
      <View style={styles.legendItem}>
        <View
          style={[styles.legendNotTaken, { borderColor: colors.separator }]}
        />
        <Text style={[Type.caption1, { color: colors.textSecondary }]}>
          {t("abitur.blockI.legend.notTaken")}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    borderCurve: "continuous",
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 6,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 6,
    gap: 2,
  },
  headerCell: {
    width: CELL_WIDTH,
    textAlign: "center",
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: CELL_HEIGHT + 6,
    paddingVertical: 3,
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  nameColumn: {
    flex: 1,
    paddingLeft: 4,
  },
  name: {
    flexDirection: "row",
    // Small phones: the weight moves below a name that needs the whole line.
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 6,
    paddingRight: 4,
  },
  nameText: {
    flexShrink: 1,
  },
  cellAnchor: {
    alignSelf: "center",
  },
  cell: {
    width: CELL_WIDTH,
    height: CELL_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    borderCurve: "continuous",
  },
  notTaken: {
    width: 18,
    height: 0,
    borderTopWidth: 2,
    borderRadius: 1,
  },
  /** Pflicht: a small square in the corner (no icon at this size). */
  markerRight: {
    position: "absolute",
    top: 3,
    right: 3,
    width: 5,
    height: 5,
    borderRadius: 1,
  },
  /** Manually set: a solid ink dot on the cell corner. */
  markerLeft: {
    position: "absolute",
    top: -2,
    left: 0,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 1.5,
  },
  legendMark: {
    position: "relative",
    top: 0,
    right: 0,
    width: 7,
    height: 7,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 14,
    rowGap: 8,
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendSwatch: {
    width: 18,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
  },
  legendPin: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendNotTaken: {
    width: 14,
    height: 0,
    borderTopWidth: 2,
    borderRadius: 1,
  },
});
