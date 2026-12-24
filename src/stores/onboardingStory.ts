// The first run while it is running: the goal and the state (before a
// profile exists), the answers to the two questions, whether the story was
// skipped and where the student is. Persisted (AsyncStorage), so an app
// that is closed in the middle opens again on the same step; the answers
// are not stored, only sent as analytics enum values. Everything else the
// steps save goes straight into SQLite. Cleared when the onboarding is
// finished and with "Alle Daten löschen".

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { listStates } from "@domain/index";
import type { StateCode } from "@domain/model";
import { trackOnboardingAnswer } from "@services/analytics/appEvents";
import { useProfileStore } from "@stores/profileStore";
import {
  STORY_STEPS,
  isOnboardingPlace,
  type Answer,
  type OnboardingPlace,
  type Question,
  type StoryStep,
} from "@utils/onboardingStory";
import type { KeptDrafts } from "@utils/keptDrafts";

/** Preselected goal (2,0). */
export const DEFAULT_TARGET_TENTHS = 20;

type Answers = { [Q in Question]?: Answer<Q> };

interface OnboardingStoryState {
  /** Goal in tenths; null until one is chosen on the goal page. */
  target: number | null;
  /** Chosen state; the profile only exists after the year. */
  state: StateCode | null;
  answers: Answers;
  /** Story step "Überspringen" left from, else null. */
  skippedAt: StoryStep | null;
  /** Step the student is on; null before the start. */
  place: OnboardingPlace | null;
  /** Choices of the setup steps not saved with "Weiter" yet. */
  drafts: KeptDrafts;
  /**
   * Counts changes made from the summary. Steps still on the stack start
   * over from the saved data, so going back never shows an old choice.
   */
  revision: number;
  chooseTarget: (tenths: number) => void;
  chooseState: (state: StateCode) => void;
  answer: <Q extends Question>(question: Q, answer: Answer<Q>) => void;
  /**
   * "Überspringen": the rest of the story is not counted. `unanswered` is
   * the question that was still open.
   */
  skip: (step: StoryStep, unanswered?: Question) => void;
  /** Called by every step when it comes on screen. */
  visit: (place: OnboardingPlace) => void;
  /**
   * Writes the chosen goal into the profile once it exists (the goal page
   * comes before state and year create it). No-op without a choice.
   */
  commitTarget: () => Promise<void>;
  keepDraft: <K extends keyof KeptDrafts>(
    step: K,
    draft: KeptDrafts[K] | undefined,
  ) => void;
  /** "Übernehmen" on a step opened from the summary. */
  applyEdit: () => void;
  reset: () => void;
}

const EMPTY = {
  target: null,
  state: null,
  answers: {},
  skippedAt: null,
  place: null,
  drafts: {} as KeptDrafts,
  revision: 0,
};

export const useOnboardingStory = create<OnboardingStoryState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      chooseTarget: (tenths) => set({ target: tenths }),
      chooseState: (state) => set({ state }),
      answer: (question, answer) => {
        // Going back and keeping the answer must not count twice.
        if (get().answers[question] !== answer) {
          trackOnboardingAnswer(question, answer);
        }
        set((state) => ({ answers: { ...state.answers, [question]: answer } }));
      },
      skip: (step, unanswered) => {
        if (unanswered) trackOnboardingAnswer(unanswered, "skipped");
        set({ skippedAt: step });
      },
      visit: (place) => {
        // Back on a story step: the story counts in full again.
        const inStory = STORY_STEPS.some((step) => step === place);
        set(inStory ? { place, skippedAt: null } : { place });
      },
      commitTarget: async () => {
        const { target } = get();
        const profiles = useProfileStore.getState();
        if (target === null || !profiles.profile) return;
        if (profiles.profile.targetTenths !== target) {
          await profiles.setTarget(target);
        }
      },
      keepDraft: (step, draft) => {
        if (get().drafts[step] === draft) return;
        set((state) => ({ drafts: { ...state.drafts, [step]: draft } }));
      },
      applyEdit: () =>
        set((state) => ({ revision: state.revision + 1, drafts: {} })),
      reset: () => set(EMPTY),
    }),
    {
      name: "abiapp.onboarding",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ target, state, skippedAt, place, drafts }) => ({
        target,
        state,
        skippedAt,
        place,
        drafts,
      }),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as Partial<OnboardingStoryState>;
        return {
          ...current,
          target: typeof stored.target === "number" ? stored.target : null,
          state:
            listStates().find((item) => item.code === stored.state)?.code ??
            null,
          skippedAt:
            STORY_STEPS.find((step) => step === stored.skippedAt) ?? null,
          place: isOnboardingPlace(stored.place) ? stored.place : null,
          drafts: stored.drafts ?? {},
        };
      },
    },
  ),
);

/** The goal the story shows: the choice, else the profile's, else 2,0. */
export const useStoryTarget = (): number => {
  const chosen = useOnboardingStory((state) => state.target);
  const saved = useProfileStore((state) => state.profile?.targetTenths ?? null);
  return chosen ?? saved ?? DEFAULT_TARGET_TENTHS;
};
