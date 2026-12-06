import { describe, expect, it } from "vitest";
import { planWeekWorkouts } from "@wydolni/core/week-workouts-plan";
import type { PlanDayRow } from "@wydolni/data/plan";
import { weekPlanDays } from "./WeekWorkoutsExport";
import type { Athlete } from "./data";

const athlete = { level: "C", zones: { t10k: 240, hr: null } } as unknown as Athlete;
const row = (over: Partial<PlanDayRow>): PlanDayRow =>
  ({ day: "2026-12-07", title: null, catalog_unit_id: null, race_id: null, planned_distance_m: null, planned_duration_s: null, status: "planned", ...over }) as PlanDayRow;

describe("weekPlanDays", () => {
  it("maps plan rows to week days; skipped and race rows give no workout", () => {
    const days = weekPlanDays(
      [
        row({ day: "2026-12-07", status: "skipped", planned_distance_m: 10000 }),
        row({ day: "2026-12-08", race_id: "r1", title: "Race", planned_distance_m: 10000 }),
      ],
      athlete,
    );
    expect(days.map((d) => d.date)).toEqual(["2026-12-07", "2026-12-08"]);
    expect(planWeekWorkouts(days).items).toEqual([]);
  });
});
