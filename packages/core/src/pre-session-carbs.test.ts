import { describe, expect, it } from "vitest";
import { preSessionCarbs } from "./pre-session-carbs";

const intervals = { startMin: 16 * 60 + 30, durationMin: 60, rpe: 8 };
const easy = { startMin: 7 * 60, durationMin: 40, rpe: 3 };
const at = (h: number, m = 0) => h * 60 + m;

describe("preSessionCarbs", () => {
  it("sums carbs eaten 4 h to 1 h before the hard session", () => {
    const meals = [
      { atMin: at(12, 30), carbsG: 60 }, // window start, included
      { atMin: at(14), carbsG: 25.4 },
      { atMin: at(15, 30), carbsG: 10 }, // window end, included
      { atMin: at(15, 45), carbsG: 30 }, // too close
      { atMin: at(8), carbsG: 80 }, // too early
      { atMin: null, carbsG: 50 }, // no time
      { atMin: at(13), carbsG: null },
    ];
    expect(preSessionCarbs([easy, intervals], meals)).toEqual({ sessionStartMin: at(16, 30), carbsG: 95, mealsInWindow: 4, untimedMeals: 1 });
  });

  it("null without a long or hard session, or when the window starts before midnight", () => {
    expect(preSessionCarbs([easy], [{ atMin: at(5), carbsG: 40 }])).toBeNull();
    expect(preSessionCarbs([{ startMin: at(3), durationMin: 100, distanceKm: 20 }], [{ atMin: at(1), carbsG: 40 }])).toBeNull();
    expect(preSessionCarbs([], [])).toBeNull();
  });

  it("uses the first hard session of the day and reports 0 g when nothing was eaten in the window", () => {
    const later = { startMin: at(19), durationMin: 50, rpe: 9 };
    expect(preSessionCarbs([later, intervals], [])).toEqual({ sessionStartMin: at(16, 30), carbsG: 0, mealsInWindow: 0, untimedMeals: 0 });
  });
});
