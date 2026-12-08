import { describe, expect, it } from "vitest";
import { learnedMealTypeForHour, type MealTimeSample } from "./meal-type-habits";

// Winter: Warsaw = UTC+1, so 04:xxZ is 05:xx local.
const at = (h: number, d = 1) => `2026-12-${String(d).padStart(2, "0")}T${String(h).padStart(2, "0")}:15:00Z`;
const many = (n: number, type: MealTimeSample["meal_type"], utcHour: number): MealTimeSample[] =>
  Array.from({ length: n }, (_, i) => ({ meal_type: type, at: at(utcHour, (i % 28) + 1) }));

describe("learnedMealTypeForHour", () => {
  it("falls back to the clock rule with fewer than 10 meals", () => {
    expect(learnedMealTypeForHour(5, many(9, "dinner", 4))).toBe("breakfast");
  });
  it("learns that 05:xx is breakfast for an early runner", () => {
    const s = [...many(6, "breakfast", 4), ...many(6, "lunch", 11)];
    expect(learnedMealTypeForHour(5, s)).toBe("breakfast");
    expect(learnedMealTypeForHour(12, s)).toBe("lunch");
  });
  it("learns a shift pattern that differs from the clock (dinner at 07:xx)", () => {
    const s = [...many(6, "dinner", 6), ...many(6, "snack", 20)];
    expect(learnedMealTypeForHour(7, s)).toBe("dinner");
  });
  it("is stable on ties and falls back", () => {
    const s = [...many(3, "lunch", 6), ...many(3, "dinner", 6), ...many(6, "snack", 20)];
    expect(learnedMealTypeForHour(7, s)).toBe("breakfast");
  });
  it("falls back for an hour with a single meal or no meals", () => {
    const s = [...many(11, "snack", 20), ...many(1, "dinner", 6)];
    expect(learnedMealTypeForHour(7, s)).toBe("breakfast");
    expect(learnedMealTypeForHour(15, s)).toBe("lunch");
  });
  it("ignores invalid timestamps and hours", () => {
    const s = [...many(10, "dinner", 6), { meal_type: "snack" as const, at: "nope" }];
    expect(learnedMealTypeForHour(7, s)).toBe("dinner");
    expect(learnedMealTypeForHour(30, s)).toBe("snack");
  });
  it("uses Warsaw local hour, not UTC", () => {
    expect(learnedMealTypeForHour(0, many(10, "snack", 23))).toBe("snack");
  });
});
