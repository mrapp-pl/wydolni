import { describe, expect, it } from "vitest";
import { dayKindFromRuns } from "./day-kind-journal";
import { RECOVERY_MEAL } from "./recovery-meal";

describe("dayKindFromRuns (#2242)", () => {
  it("long by distance or duration, hard by RPE, otherwise easy", () => {
    expect(dayKindFromRuns([{ distanceKm: 20, durationMin: 110 }])).toBe("long");
    expect(dayKindFromRuns([{ distanceKm: 12, durationMin: RECOVERY_MEAL.longMin }])).toBe("long");
    expect(dayKindFromRuns([{ distanceKm: 10, durationMin: 50, rpe: 8 }])).toBe("quality");
    expect(dayKindFromRuns([{ distanceKm: 10, durationMin: 50, rpe: 4 }])).toBe("easy");
    expect(dayKindFromRuns([{ distanceKm: 3, durationMin: 20, rpe: 9 }])).toBe("easy"); // too short to count as hard
  });

  it("catalog units map like the plan; the heaviest run of the day wins", () => {
    expect(dayKindFromRuns([{ distanceKm: 8, durationMin: 45, unitCode: "D1" }])).toBe("long");
    expect(dayKindFromRuns([{ distanceKm: 6, durationMin: 30 }, { distanceKm: 18, durationMin: 100 }])).toBe("long");
  });

  it("null without runs", () => {
    expect(dayKindFromRuns([])).toBeNull();
  });
});
