import { describe, expect, it } from "vitest";

import { currentHalfYear } from "@domain/index";

import {
  hasStartedQualification,
  nextOpenCell,
  pastCells,
  pastHalfYears,
  pastProgress,
  type PastCell,
  type PastValue,
} from "../pastHalfYears";

describe("pastHalfYears", () => {
  const on = (current: number, isoDate: string) =>
    pastHalfYears({
      current,
      halfYearCount: 4,
      abiturYear: 2027,
      date: new Date(`${isoDate}T12:00:00`),
    });

  it("lists the half-years before the current one", () => {
    expect(on(0, "2025-10-01")).toEqual([]);
    expect(on(2, "2026-11-21")).toEqual([0, 1]);
    expect(on(3, "2027-03-31")).toEqual([0, 1, 2]);
  });

  it("adds the last half-year from April of the Abitur year", () => {
    expect(on(3, "2027-04-01")).toEqual([0, 1, 2, 3]);
    expect(on(3, "2027-09-01")).toEqual([0, 1, 2, 3]);
  });
});

describe("hasStartedQualification", () => {
  const started = (abiturYear: number, isoDate: string) =>
    hasStartedQualification(
      (date) =>
        currentHalfYear({
          rulesetId: "NW-2030",
          abiturYear,
          courses: [],
          date,
        }),
      new Date(`${isoDate}T12:00:00`),
    );

  it("starts on 1 August two school years before the Abitur", () => {
    expect(started(2030, "2028-07-15")).toBe(false);
    expect(started(2030, "2028-08-02")).toBe(true);
    expect(started(2030, "2030-05-01")).toBe(true);
    expect(started(2031, "2028-11-21")).toBe(false);
  });
});

describe("entry order", () => {
  const cells = pastCells(["de", "ma"], [0, 1]);
  const values: Record<string, PastValue> = {};
  const valueOf = (cell: PastCell): PastValue =>
    values[`${cell.subjectId}${cell.halfYear}`] ?? {
      points: null,
      taken: true,
    };
  const cell = (subjectId: string, halfYear: number) => ({
    subjectId,
    halfYear,
  });

  it("goes report card by report card, skips filled and dropped courses", () => {
    expect(cells).toEqual([
      cell("de", 0),
      cell("ma", 0),
      cell("de", 1),
      cell("ma", 1),
    ]);
    expect(nextOpenCell(cells, valueOf, null)).toEqual(cell("de", 0));
    expect(nextOpenCell(cells, valueOf, cell("de", 0))).toEqual(cell("ma", 0));
    values.de1 = { points: null, taken: false };
    expect(nextOpenCell(cells, valueOf, cell("ma", 0))).toEqual(cell("ma", 1));
  });

  it("returns to gaps before the cell, ends when nothing is open", () => {
    expect(nextOpenCell(cells, valueOf, cell("ma", 1))).toEqual(cell("de", 0));
    values.de0 = { points: 0, taken: true };
    values.ma0 = { points: 11, taken: true };
    expect(pastProgress(cells, valueOf)).toEqual({ filled: 2, total: 3 });
    values.ma1 = { points: 9, taken: true };
    expect(nextOpenCell(cells, valueOf, cell("ma", 1))).toBeNull();
    expect(pastProgress(cells, valueOf)).toEqual({ filled: 3, total: 3 });
  });
});
