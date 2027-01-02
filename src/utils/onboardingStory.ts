// The onboarding flow as data: the story (goal, colour, two questions with
// the scene that answers each, how the app works), the setup steps, the
// step numbers of the whole flow and where a restart picks it up again.
// Pure functions.
//
// Question and answer keys are analytics enum values
// (`onboarding_answer.question` / `.answer`): never rename them.
// `examShare` and `calculatedBefore` were asked up to 2.0 build 1 and stay
// reserved.

export const QUESTIONS = {
  explain: ["yes", "roughly", "no"],
  focus: ["harder", "counts", "both", "first"],
} as const;

export type Question = keyof typeof QUESTIONS;
export type Answer<Q extends Question = Question> =
  (typeof QUESTIONS)[Q][number];

export const isQuestion = (value: unknown): value is Question =>
  typeof value === "string" && Object.keys(QUESTIONS).includes(value);

/**
 * Which headline the scene opens with, as a key below
 * `onboarding.story.<question>.headline`. The scene answers the answer:
 * several answers can share one headline.
 */
export function sceneHeadline(question: Question, answer: Answer): string {
  switch (question) {
    case "explain":
      return answer;
    case "focus":
      return answer === "counts" ? "counts" : "other";
  }
}

/** Steps before the state; "Überspringen" jumps over the rest of them. */
export const STORY_STEPS = [
  "goal",
  "accent",
  "explain",
  "focus",
  "flow",
] as const;
export type StoryStep = (typeof STORY_STEPS)[number];

/** Steps that set the app up, in flow order. */
export const SETUP_STEPS = [
  "state",
  "year",
  "subjects",
  "levels",
  "exams",
  "history",
  "source",
] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** Every counted step (welcome and result are not counted). */
export type OnboardingStepId = StoryStep | SetupStep;

/** Where the flow can stand; "done" is the result. */
export type OnboardingPlace = OnboardingStepId | "done";

const isStory = (id: OnboardingPlace): id is StoryStep =>
  (STORY_STEPS as readonly string[]).includes(id);

export const isOnboardingPlace = (value: unknown): value is OnboardingPlace =>
  value === "done" ||
  (typeof value === "string" &&
    [...STORY_STEPS, ...SETUP_STEPS].some((step) => step === value));

/**
 * 1-based step number and total of the counted flow. After "Überspringen"
 * on a story step the rest of the story is gone: the step skipped from
 * still counts, the ones after it do not. `hasHistory` is false when no
 * half-year is finished yet, so there is nothing to fill in.
 */
export function stepProgress(
  id: OnboardingStepId,
  options: { skippedAt: StoryStep | null; hasHistory: boolean },
): { step: number; total: number } {
  const { skippedAt, hasHistory } = options;
  const story =
    skippedAt === null
      ? STORY_STEPS
      : STORY_STEPS.slice(0, STORY_STEPS.indexOf(skippedAt) + 1);
  const setup = SETUP_STEPS.filter((step) => hasHistory || step !== "history");
  const total = story.length + setup.length;
  if (isStory(id)) {
    return {
      step: Math.min(story.length, STORY_STEPS.indexOf(id) + 1),
      total,
    };
  }
  // The history step itself is only ever shown when it counts.
  const index = Math.max(0, setup.indexOf(id));
  return { step: story.length + 1 + index, total };
}

/**
 * The steps on the stack after a restart, first to last; the last one is
 * where the student left. Back walks through them. Setup steps need the
 * data the steps before them saved: what is missing sends the student to
 * the step that asks for it, never to an empty page.
 */
export function resumeSteps(
  place: OnboardingPlace | null,
  has: {
    state: boolean;
    profile: boolean;
    subjects: boolean;
    history: boolean;
  },
): OnboardingPlace[] {
  if (place === null) return [];
  if (isStory(place)) {
    return STORY_STEPS.slice(0, STORY_STEPS.indexOf(place) + 1);
  }
  const reachable: OnboardingPlace[] = ["state"];
  if (has.state) reachable.push("year");
  if (has.state && has.profile) reachable.push("subjects");
  if (has.state && has.profile && has.subjects) {
    reachable.push("levels", "exams");
    if (has.history) reachable.push("history");
    reachable.push("source", "done");
  }
  const flow: OnboardingPlace[] = [...SETUP_STEPS, "done"];
  const limit = flow.indexOf(place);
  return reachable.filter((step) => flow.indexOf(step) <= limit);
}
