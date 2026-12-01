import { describe, expect, it } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";
import { planDayEvent } from "./ical";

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

  it("pomija pominięte treningi", () => {
    expect(planDayEvent(day({ status: "skipped" }))).toBeNull();
  });

  it("pomija dni startu (są osobnymi wydarzeniami)", () => {
    expect(planDayEvent(day({ race_id: "r1" }))).toBeNull();
  });
});
