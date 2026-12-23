import { describe, expect, it } from "vitest";
import { catalogUnitId, type PlanDayRow } from "./plan";
import { planDayEvent, planRangeToIcs } from "./plan-ics";

function day(over: Partial<PlanDayRow>): PlanDayRow {
  return {
    id: "d1",
    day: "2026-12-03",
    race_id: null,
    status: "planned",
    title: "Spokojne 8 km",
    description: null,
    catalog_unit_id: null,
    ...over,
  } as PlanDayRow;
}

describe("planDayEvent", () => {
  it("mapuje dzień planu na wydarzenie całodniowe", () => {
    const e = planDayEvent(day({}));
    expect(e).toMatchObject({ uid: "plan-d1", date: "2026-12-03", summary: expect.stringContaining("Spokojne 8 km") });
    expect(e?.startTime).toBeUndefined();
  });

  it("own description: the summary does not name other intervals than the description", () => {
    const e = planDayEvent(day({ catalog_unit_id: catalogUnitId("P4"), title: "5×2 km", planned_distance_m: 14_000, description: "6×1 km po 4:05" }));
    expect(e).toMatchObject({ summary: "P4 Próg · 14 km", description: "6×1 km po 4:05" });
  });

  it("pomija pominięte treningi", () => {
    expect(planDayEvent(day({ status: "skipped" }))).toBeNull();
  });

  it("pomija dni startu (są osobnymi wydarzeniami)", () => {
    expect(planDayEvent(day({ race_id: "r1" }))).toBeNull();
  });
});

describe("planRangeToIcs", () => {
  const now = new Date("2026-12-05T10:00:00Z");
  const week = { from: "2026-12-07", to: "2026-12-13" };

  it("includes only days inside the range, without skipped and race days", () => {
    const days = [
      day({ id: "a", day: "2026-12-06" }),
      day({ id: "b", day: "2026-12-07", title: "Easy 6 km" }),
      day({ id: "c", day: "2026-12-13", title: "Long 14 km" }),
      day({ id: "d", day: "2026-12-10", status: "skipped" }),
      day({ id: "e", day: "2026-12-11", race_id: "r1" }),
      day({ id: "f", day: "2026-12-14" }),
    ];
    const result = planRangeToIcs(days, week, "Wydolni", now);
    expect(result?.eventCount).toBe(2);
    expect(result?.ics).toContain("BEGIN:VCALENDAR");
    expect(result?.ics).toContain("Easy 6 km");
    expect(result?.ics).toContain("Long 14 km");
    expect(result?.ics).not.toContain("plan-a");
  });

  it("returns null when nothing is planned in the range", () => {
    expect(planRangeToIcs([day({ day: "2026-12-20" })], week, "Wydolni", now)).toBeNull();
    expect(planRangeToIcs([], week, "Wydolni", now)).toBeNull();
  });

  it("supports a single-day range (today's session)", () => {
    const days = [day({ id: "a", day: "2026-12-06", title: "Today 8 km" }), day({ id: "b", day: "2026-12-07", title: "Tomorrow" })];
    const result = planRangeToIcs(days, { from: "2026-12-06", to: "2026-12-06" }, "Wydolni", now);
    expect(result?.eventCount).toBe(1);
    expect(result?.ics).toContain("Today 8 km");
    expect(result?.ics).not.toContain("Tomorrow");
  });
});
