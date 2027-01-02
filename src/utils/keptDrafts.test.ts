import { describe, expect, it } from "vitest";

import {
  examsDiffer,
  restoreExams,
  restoreSubjects,
  subjectsDiffer,
  type CustomSubjectDraft,
  type SubjectsChoice,
} from "./keptDrafts";

const own = (patch: Partial<CustomSubjectDraft>): CustomSubjectDraft => ({
  key: "k",
  subjectId: null,
  name: "Robotik",
  field: "science",
  selected: true,
  orphan: false,
  ...patch,
});
const none = { name: "", field: null };
const catalog = new Set(["de", "ma", "en"]);

describe("kept subjects", () => {
  it("starts from the saved choice without a kept one", () => {
    const saved = { keys: ["de", "ma"], custom: [] };
    expect(restoreSubjects(undefined, saved, catalog)).toEqual({
      ...saved,
      typed: none,
    });
  });

  it("keeps taps, new own subjects and a half-typed name", () => {
    const kept: SubjectsChoice = {
      keys: ["de", "ma", "en"],
      custom: [own({})],
      typed: { name: "Tan", field: null },
    };
    expect(
      restoreSubjects(kept, { keys: ["de", "ma"], custom: [] }, catalog),
    ).toEqual(kept);
  });

  it("drops what the new state or the database no longer has", () => {
    const kept: SubjectsChoice = {
      keys: ["de", "la"],
      custom: [own({ key: "gone", subjectId: "gone" })],
      typed: none,
    };
    const orphan = own({ key: "s1", subjectId: "s1", orphan: true });
    expect(
      restoreSubjects(kept, { keys: ["de"], custom: [orphan] }, catalog),
    ).toEqual({ keys: ["de"], custom: [orphan], typed: none });
  });

  it("differs from the saved choice only by what is not saved", () => {
    const saved = { keys: ["de", "ma"], custom: [own({ subjectId: "s1" })] };
    expect(
      subjectsDiffer({ ...saved, keys: ["ma", "de"], typed: none }, saved),
    ).toBe(false);
    expect(subjectsDiffer({ ...saved, keys: ["de"], typed: none }, saved)).toBe(
      true,
    );
    expect(
      subjectsDiffer({ ...saved, custom: [own({})], typed: none }, saved),
    ).toBe(true);
  });
});

describe("kept exams", () => {
  const kept = {
    variantId: "v",
    assignment: { P1: "a", P2: null },
    elevatedIds: ["a", "b"],
  };

  it("holds as long as the elevated subjects are the same", () => {
    expect(restoreExams(kept, ["b", "a"])?.assignment).toEqual(kept.assignment);
    expect(restoreExams(kept, ["a", "c"])).toBeNull();
    expect(restoreExams(undefined, [])).toBeNull();
  });

  it("treats an empty slot like none", () => {
    const saved = { variantId: "v", assignment: { P1: "a" } };
    expect(examsDiffer(kept, saved)).toBe(false);
    expect(examsDiffer({ ...kept, assignment: {} }, saved)).toBe(true);
    expect(examsDiffer({ ...kept, variantId: "w" }, saved)).toBe(true);
  });
});
