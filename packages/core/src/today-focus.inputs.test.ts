import { describe, expect, it } from "vitest";
import { daysSinceWeighIns, keepsFoodDiary, weighInDue } from "./today-focus";

describe("inputs of the Today primary action", () => {
  it("counts days since each weigh-in and skips entries without a weight", () => {
    const rows = [{ day: "2026-12-14", weightKg: 70 }, { day: "2026-12-20", weightKg: null }, { day: "2026-12-21", weightKg: null }, { day: "2026-12-20", weightKg: 69.5 }];
    expect(daysSinceWeighIns(rows, "2026-12-28")).toEqual([14, 8]);
    expect(weighInDue(daysSinceWeighIns(rows, "2026-12-28"))).toBe(true);
  });

  it("needs meals on three different days of the last seven, today not counted", () => {
    expect(keepsFoodDiary(["2026-12-21", "2026-12-24", "2026-12-27"], "2026-12-28")).toBe(true);
    expect(keepsFoodDiary(["2026-12-27", "2026-12-27", "2026-12-27", "2026-12-28"], "2026-12-28")).toBe(false);
    expect(keepsFoodDiary(["2026-12-20", "2026-12-24", "2026-12-27"], "2026-12-28")).toBe(false);
  });
});
