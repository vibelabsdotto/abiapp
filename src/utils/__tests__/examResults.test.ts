import { describe, expect, it } from "vitest";

import { moveExamResults } from "../examResults";

const result = (slot: string, mainPoints: number) => ({ slot, mainPoints });

describe("moveExamResults", () => {
  it("moves the results with their subjects when two slots swap", () => {
    const { kept, lost } = moveExamResults(
      [result("P1", 13), result("P2", 12)],
      { P1: "ma", P2: "en" },
      { P1: "en", P2: "ma" },
    );
    expect(kept).toEqual([result("P2", 13), result("P1", 12)]);
    expect(lost).toEqual([]);
  });

  it("reports results of subjects that are no exam subject any more", () => {
    const { kept, lost } = moveExamResults(
      [result("P1", 13), result("P4", 9)],
      { P1: "ma", P4: "ge" },
      { P1: "ma", P4: "bi" },
    );
    expect(kept).toEqual([result("P1", 13)]);
    expect(lost).toEqual([result("P4", 9)]);
  });

  it("keeps a result without a subject in its slot", () => {
    const bll = [result("P5", 11)];
    expect(moveExamResults(bll, { P1: "ma" }, { P1: "de" }).kept).toEqual(bll);
  });

  it("does not hand a result without a subject to a new subject", () => {
    const { kept, lost } = moveExamResults(
      [result("P5", 11)],
      {},
      { P5: "bi" },
    );
    expect(kept).toEqual([]);
    expect(lost).toEqual([result("P5", 11)]);
  });
});
