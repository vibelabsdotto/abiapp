import { describe, expect, it } from "vitest";

import {
  SETUP_STEPS,
  STORY_STEPS,
  isOnboardingPlace,
  isQuestion,
  resumeSteps,
  sceneHeadline,
  stepProgress,
} from "../onboardingStory";

describe("sceneHeadline", () => {
  it("answers every answer of explain on its own", () => {
    expect(sceneHeadline("explain", "yes")).toBe("yes");
    expect(sceneHeadline("explain", "roughly")).toBe("roughly");
    expect(sceneHeadline("explain", "no")).toBe("no");
  });

  it("confirms the right answer of focus, corrects the others", () => {
    expect(sceneHeadline("focus", "counts")).toBe("counts");
    for (const answer of ["harder", "both", "first"] as const) {
      expect(sceneHeadline("focus", answer)).toBe("other");
    }
  });
});

describe("stepProgress", () => {
  const all = { skippedAt: null, hasHistory: true };

  it("numbers every step once, in flow order", () => {
    const steps = [...STORY_STEPS, ...SETUP_STEPS];
    steps.forEach((step, index) =>
      expect(stepProgress(step, all)).toEqual({
        step: index + 1,
        total: steps.length,
      }),
    );
  });

  it("leaves out the history when no half-year is finished", () => {
    const options = { skippedAt: null, hasHistory: false };
    const total = STORY_STEPS.length + SETUP_STEPS.length - 1;
    expect(stepProgress("exams", options)).toEqual({ step: total - 1, total });
    expect(stepProgress("source", options)).toEqual({ step: total, total });
  });

  it("drops the story steps after the one skipped from", () => {
    const options = { skippedAt: "explain", hasHistory: true } as const;
    const total = 3 + SETUP_STEPS.length;
    expect(stepProgress("explain", options)).toEqual({ step: 3, total });
    expect(stepProgress("state", options)).toEqual({ step: 4, total });
    expect(stepProgress("source", options)).toEqual({ step: total, total });
    // Never past the story when a later page is still on screen.
    expect(stepProgress("flow", options).step).toBe(3);
  });
});

describe("resumeSteps", () => {
  const everything = {
    state: true,
    profile: true,
    subjects: true,
    history: true,
  };

  it("starts at the welcome without a saved place", () => {
    expect(resumeSteps(null, everything)).toEqual([]);
  });

  it("goes back to the story step with the ones before it", () => {
    expect(
      resumeSteps("explain", {
        state: false,
        profile: false,
        subjects: false,
        history: true,
      }),
    ).toEqual(["goal", "accent", "explain"]);
  });

  it("goes back to the setup step with the setup steps before it", () => {
    expect(resumeSteps("exams", everything)).toEqual([
      "state",
      "year",
      "subjects",
      "levels",
      "exams",
    ]);
    expect(resumeSteps("done", everything)).toEqual([...SETUP_STEPS, "done"]);
  });

  it("leaves out the history when there is none", () => {
    expect(resumeSteps("done", { ...everything, history: false })).toEqual([
      "state",
      "year",
      "subjects",
      "levels",
      "exams",
      "source",
      "done",
    ]);
    expect(
      resumeSteps("history", { ...everything, history: false }).at(-1),
    ).toBe("exams");
  });

  it("stops at the first step whose data is missing", () => {
    expect(resumeSteps("done", { ...everything, subjects: false })).toEqual([
      "state",
      "year",
      "subjects",
    ]);
    expect(
      resumeSteps("levels", { ...everything, profile: false, subjects: false }),
    ).toEqual(["state", "year"]);
    expect(
      resumeSteps("year", {
        state: false,
        profile: false,
        subjects: false,
        history: true,
      }),
    ).toEqual(["state"]);
  });
});

describe("guards", () => {
  it("accepts only known keys", () => {
    expect(isQuestion("focus")).toBe(true);
    expect(isQuestion("examShare")).toBe(false);
    expect(isOnboardingPlace("history")).toBe(true);
    expect(isOnboardingPlace("done")).toBe(true);
    expect(isOnboardingPlace("rules")).toBe(false);
    expect(isOnboardingPlace(undefined)).toBe(false);
  });
});
