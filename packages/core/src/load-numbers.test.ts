import { describe, expect, it } from "vitest";
import { hasShortLoadHistory, loadWeeksCollected, showsLoadNumbers } from "./training-load";

describe("load numbers while history is short (#2445)", () => {
  it("shows no numbers with no data or while collecting", () => {
    expect(showsLoadNumbers("noData")).toBe(false);
    expect(showsLoadNumbers("building")).toBe(false);
    for (const state of ["fresh", "balanced", "productive", "overreaching"] as const) expect(showsLoadNumbers(state)).toBe(true);
  });

  it("counts full weeks up to the fourth", () => {
    expect(loadWeeksCollected(0)).toBeNull();
    expect(loadWeeksCollected(6)).toEqual({ done: 0, of: 4 });
    expect(loadWeeksCollected(7)).toEqual({ done: 1, of: 4 });
    expect(loadWeeksCollected(27)).toEqual({ done: 3, of: 4 });
    expect(loadWeeksCollected(28)).toBeNull();
  });

  it("is short until the oldest training is four weeks old", () => {
    expect(hasShortLoadHistory([], "2026-12-29")).toBe(false);
    expect(hasShortLoadHistory([{ date: "2026-12-20" }, { date: "2026-12-03" }], "2026-12-29")).toBe(true);
    expect(hasShortLoadHistory([{ date: "2026-12-02" }], "2026-12-29")).toBe(false);
  });
});
