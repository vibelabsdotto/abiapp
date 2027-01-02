import { describe, expect, it } from "vitest";

import { moveExamResults, resultOwners } from "../examResults";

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

  it("does not give the BLL result to a subject left over in its slot", () => {
    // "bi" was the oral P5 before the student switched to the BLL.
    const owners = resultOwners(
      [
        { id: "ma", examSlot: "P1" },
        { id: "bi", examSlot: "P5" },
      ],
      new Set(["P1", "P2", "P3", "P4"]),
    );
    const bll = [result("P5", 11)];
    expect(owners).toEqual({ P1: "ma" });
    expect(moveExamResults(bll, owners, { P1: "ma", P4: "bi" }).kept).toEqual(
      bll,
    );
  });
});
