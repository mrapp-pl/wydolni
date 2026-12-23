import { describe, expect, it } from "vitest";
import type { AdaptChange } from "@wydolni/core/plan-adapt";
import { adaptChangePatch, catalogUnitId } from "./plan";

const row = { planned_distance_m: 8000, planned_duration_s: 3600 };
const opts = { note: "n", minimumTitle: "Minimum" };
const base = { id: "d1", date: "2026-12-08" };

describe("adaptChangePatch", () => {
  it("returns null for keep (nothing to save)", () => {
    expect(adaptChangePatch({ ...base, action: "keep", reason: "tiredQuality" }, row, opts)).toBeNull();
  });

  it("skip marks the day skipped and keeps the note", () => {
    expect(adaptChangePatch({ ...base, action: "skip", reason: "tiredQuality" }, row, opts)).toEqual({ status: "skipped", athlete_note: "n" });
  });

  it("move only changes the day", () => {
    expect(adaptChangePatch({ ...base, action: "move", toDate: "2026-12-10", reason: "tiredQuality" }, row, opts)).toEqual({
      day: "2026-12-10",
      athlete_note: "n",
    });
  });

  it("ease swaps the unit, clears stale fields and stores km as rounded metres", () => {
    const change: AdaptChange = { ...base, action: "ease", unit: "E4", distanceKm: 6.2504, durationS: 0, reason: "tiredQuality" };
    expect(adaptChangePatch(change, row, opts)).toEqual({
      catalog_unit_id: catalogUnitId("E4"),
      title: null,
      description: null,
      planned_distance_m: 6250,
      planned_duration_s: null,
      intensity: null,
      hr_limit: null,
      athlete_note: "n",
    });
  });

  it("ease by time only leaves the distance empty", () => {
    const change: AdaptChange = { ...base, action: "ease", unit: "E4", distanceKm: 0, durationS: 1500, reason: "illReturn" };
    expect(adaptChangePatch(change, row, opts)).toMatchObject({ planned_distance_m: null, planned_duration_s: 1500 });
  });

  it("minimum is a duration-only session; the unit changes only when given", () => {
    const kept = adaptChangePatch({ ...base, action: "minimum", unit: null, durationS: 600, reason: "breakReturn" }, row, opts);
    expect(kept).toEqual({
      title: "Minimum",
      description: null,
      planned_distance_m: null,
      planned_duration_s: 600,
      intensity: null,
      hr_limit: null,
      athlete_note: "n",
    });
    expect(kept).not.toHaveProperty("catalog_unit_id");
    const swapped = adaptChangePatch({ ...base, action: "minimum", unit: "E4", durationS: 600, reason: "breakReturn" }, row, opts);
    expect(swapped).toMatchObject({ catalog_unit_id: catalogUnitId("E4") });
  });

  it("shorten keeps the old amount where the change gives none", () => {
    const byTime = adaptChangePatch({ ...base, action: "shorten", distanceKm: 0, durationS: 1800, reason: "tiredLong" }, row, opts);
    expect(byTime).toMatchObject({ planned_distance_m: 8000, planned_duration_s: 1800, title: null, intensity: null });
    const byKm = adaptChangePatch({ ...base, action: "shorten", distanceKm: 5, durationS: 0, reason: "tiredLong" }, row, opts);
    expect(byKm).toMatchObject({ planned_distance_m: 5000, planned_duration_s: 3600 });
  });
});

describe("days with their own paces (level-based plan)", () => {
  const paced = (code: string, km: number, intensity: string, description = "") => ({ planned_distance_m: km * 1000, planned_duration_s: null, catalog_unit_id: catalogUnitId(code), description, intensity });
  const reps = paced("P3", 10, "Q 5 km @4:09–4:14 · E @5:13–5:56", "Rozgrzewka ok. 2 km (5:13–5:56/km). 5×1 km, przerwa 1:00 truchtu. Schłodzenie ok. 2 km.");
  const long = paced("D6", 20, "THM 9 km @4:16 · L @5:13–5:56", "W środku 3×3 km w tempie startowym.");

  it("a hard session turned into an easy one gets the easy pace of the plan", () => {
    expect(adaptChangePatch({ ...base, action: "ease", unit: "E4", distanceKm: 7, durationS: 0, reason: "tiredQuality" }, reps, opts)).toMatchObject({
      catalog_unit_id: catalogUnitId("E4"),
      intensity: "E @5:13–5:56",
    });
    expect(adaptChangePatch({ ...base, action: "minimum", unit: "E4", durationS: 600, reason: "breakReturn" }, long, opts)).toMatchObject({ intensity: "E @5:13–5:56" });
  });

  it("a shortened easy or long run keeps its pace", () => {
    const easy = paced("E1", 10, "E @5:13–5:56", "Spokojny bieg.");
    const patch = adaptChangePatch({ ...base, action: "shorten", distanceKm: 7, durationS: 0, reason: "breakReturn" }, easy, opts);
    expect(patch).toMatchObject({ intensity: "E @5:13–5:56", planned_distance_m: 7000, title: null });
    expect(patch).not.toHaveProperty("description");
  });

  it("a shortened long run with race-pace parts becomes a plain long run", () => {
    expect(adaptChangePatch({ ...base, action: "shorten", distanceKm: 15, durationS: 0, reason: "tiredLong" }, long, opts)).toMatchObject({
      catalog_unit_id: catalogUnitId("D1"),
      description: null,
      intensity: "L @5:13–5:56",
      hr_limit: null,
      planned_distance_m: 15000,
    });
  });

  it("a shortened hard session keeps its repetitions while a shorter warm-up is enough, otherwise it becomes easy", () => {
    const less = (distanceKm: number) => adaptChangePatch({ ...base, action: "shorten", distanceKm, durationS: 0, reason: "adherenceEase" }, reps, opts)!;
    expect(less(8.5)).toEqual({
      planned_distance_m: 8500,
      planned_duration_s: null,
      athlete_note: "n",
      description: "Rozgrzewka ok. 1,3 km (5:13–5:56/km). 5×1 km, przerwa 1:00 truchtu. Schłodzenie ok. 1,3 km.",
    });
    expect(less(6)).toMatchObject({ catalog_unit_id: catalogUnitId("E1"), intensity: "E @5:13–5:56", description: null });
  });
});
