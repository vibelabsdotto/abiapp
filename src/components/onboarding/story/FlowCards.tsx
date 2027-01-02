// "So arbeitet AbiApp": three cards, one per tab, in the order of the
// daily use, each with the piece of the real app it stands for. They play
// one after the other: a grade is typed in, the courses that count light
// up, the points run to the average. Example values that hold in all 16
// states (612 points are 2,2 everywhere); the goal is the student's own.
// A tap plays them again; Reduce Motion shows the last frame.

import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated";
import {
  ChartPie,
  GraduationCap,
  LibraryBig,
  type LucideIcon,
} from "lucide-react-native";

import {
  Icon,
  PointsBadge,
  ProgressBar,
  SubjectAvatar,
  formatGrade,
} from "@components/ui";
import { FontScale, NumberType, Radius, Type } from "@constants/typography";
import { gradeFromPoints, minPointsForGrade } from "@domain/index";
import { useTranslation } from "@locales/index";
import { useStoryTarget } from "@stores/onboardingStory";
import { useThemeStore } from "@stores/themeStore";

import { demoSubject } from "../intro/IntroScreens";
import { useCount, useCue, type Cue } from "./motion";
import { StageText, useSwitch } from "./scenes/parts";

const TOTAL = 612;
const MAX = 900;

/** Each card starts when the one before has made its point. */
const GRADE_AT = 350;
const COURSES_AT = 1300;
const RESULT_AT = 2500;
const COURSE_STAGGER = 90;
const RUN_MS = 1000;

const COURSES: { key: string; points: number; counts: boolean }[] = [
  { key: "de", points: 12, counts: true },
  { key: "ma", points: 10, counts: true },
  { key: "ge", points: 6, counts: false },
  { key: "bio", points: 13, counts: true },
  { key: "ph", points: 7, counts: false },
];

export const FlowCards = () => {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const [play, setPlay] = useState(0);
  useEffect(() => {
    // The page slides in first, then the cards play.
    const timer = setTimeout(() => setPlay(1), 250);
    return () => clearTimeout(timer);
  }, []);
  const cue: Cue = { play, reduce };

  return (
    <Pressable
      onPress={() => setPlay((run) => run + 1)}
      accessible={false}
      style={styles.cards}
    >
      <FlowCard
        cue={cue}
        at={0}
        icon={LibraryBig}
        tab={t("tabs.subjects")}
        text={t("onboarding.flow.enter")}
      >
        <GradeRow cue={cue} />
      </FlowCard>
      <FlowCard
        cue={cue}
        at={COURSES_AT - 250}
        icon={GraduationCap}
        tab={t("tabs.abitur")}
        text={t("onboarding.flow.choose")}
      >
        <CourseRow cue={cue} />
      </FlowCard>
      <FlowCard
        cue={cue}
        at={RESULT_AT - 250}
        icon={ChartPie}
        tab={t("tabs.home")}
        text={t("onboarding.flow.see")}
      >
        <ResultRow cue={cue} />
      </FlowCard>
    </Pressable>
  );
};

const FlowCard = ({
  cue,
  at,
  icon,
  tab,
  text,
  children,
}: {
  cue: Cue;
  at: number;
  icon: LucideIcon;
  tab: string;
  text: string;
  children: React.ReactNode;
}) => {
  const colors = useThemeStore((state) => state.colors);
  const shown = useCue(cue, 0, 1, at, 520);
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * Math.min(1, shown.value),
  }));
  return (
    <Animated.View
      accessible
      accessibilityLabel={`${tab}. ${text}`}
      style={[styles.card, { backgroundColor: colors.card }, style]}
    >
      <View style={styles.head}>
        <Icon icon={icon} size={20} color={colors.accent} />
        <Text
          maxFontSizeMultiplier={FontScale.heading}
          style={[Type.headline, { color: colors.text }]}
        >
          {tab}
        </Text>
      </View>
      <Text style={[Type.subhead, { color: colors.textSecondary }]}>
        {text}
      </Text>
      <View style={styles.piece}>{children}</View>
    </Animated.View>
  );
};

/** A subject row; the grade drops into it. */
const GradeRow = ({ cue }: { cue: Cue }) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const drop = useCue(cue, 0, 1, GRADE_AT, 520, "land");
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, drop.value * 2),
    transform: [{ scale: 0.4 + 0.6 * drop.value }],
  }));
  return (
    <View style={styles.row}>
      <SubjectAvatar {...demoSubject("de")} size={30} />
      <StageText style={[Type.callout, styles.flex, { color: colors.text }]}>
        {t("onboarding.demo.german")}
      </StageText>
      <Animated.View style={style}>
        <PointsBadge points={12} maxFontScale={1} />
      </Animated.View>
    </View>
  );
};

/** Five courses: the ones that count fill with the accent. */
const CourseRow = ({ cue }: { cue: Cue }) => {
  const colors = useThemeStore((state) => state.colors);
  const { t } = useTranslation();
  const picked = useSwitch(cue, COURSES_AT + COURSES.length * COURSE_STAGGER);
  const count = COURSES.filter((course) => course.counts).length;
  return (
    <View style={styles.row}>
      {COURSES.map((course, index) => (
        <Course
          key={course.key}
          cue={cue}
          at={COURSES_AT + index * COURSE_STAGGER}
          points={course.points}
          counts={course.counts}
        />
      ))}
      <StageText
        style={[
          Type.footnote,
          styles.flex,
          styles.end,
          { color: picked ? colors.accent : colors.textSecondary },
        ]}
      >
        {t("onboarding.flow.counted", { count: picked ? count : 0 })}
      </StageText>
    </View>
  );
};

const Course = ({
  cue,
  at,
  points,
  counts,
}: {
  cue: Cue;
  at: number;
  points: number;
  counts: boolean;
}) => {
  const colors = useThemeStore((state) => state.colors);
  const lit = useCue(cue, 0, counts ? 1 : 0, at, 320, "ease");
  const dim = useCue(cue, 1, counts ? 1 : 0.35, at, 420, "ease");
  const litStyle = useAnimatedStyle(() => ({ opacity: lit.value }));
  const style = useAnimatedStyle(() => ({ opacity: dim.value }));
  return (
    <Animated.View style={style}>
      <PointsBadge points={points} maxFontScale={1} size="small" />
      <Animated.View
        pointerEvents="none"
        style={[styles.lit, { backgroundColor: colors.accent }, litStyle]}
      >
        <StageText
          style={[NumberType.small, { color: colors.accentForeground }]}
        >
          {points}
        </StageText>
      </Animated.View>
    </Animated.View>
  );
};

/** The average, the points as a bar with the goal, and what is missing. */
const ResultRow = ({ cue }: { cue: Cue }) => {
  const colors = useThemeStore((state) => state.colors);
  const { t, locale } = useTranslation();
  const target = useStoryTarget();
  const points = useCount(cue, 300, TOTAL, RESULT_AT, RUN_MS);
  const goal = minPointsForGrade(target);
  const missing = goal - TOTAL;
  const grade = formatGrade(target, locale);
  const done = points === TOTAL;
  return (
    <View style={styles.row}>
      <StageText style={[NumberType.display, { color: colors.text }]}>
        {formatGrade(gradeFromPoints(points).tenths ?? 40, locale)}
      </StageText>
      <View style={[styles.flex, styles.result]}>
        <ProgressBar value={points} max={MAX} height={6} markers={[goal]} />
        <StageText
          style={[
            Type.footnote,
            { color: done ? colors.text : colors.textSecondary },
          ]}
        >
          {missing > 0
            ? t("onboarding.flow.missing", { points: missing, grade })
            : t("onboarding.flow.reached", { grade })}
        </StageText>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  end: {
    textAlign: "right",
  },
  cards: {
    gap: 12,
  },
  card: {
    padding: 14,
    gap: 6,
    borderRadius: Radius.card,
    borderCurve: "continuous",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  piece: {
    marginTop: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 40,
  },
  lit: {
    ...StyleSheet.absoluteFill,
    borderRadius: Radius.badge,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
  },
  result: {
    gap: 6,
  },
});
