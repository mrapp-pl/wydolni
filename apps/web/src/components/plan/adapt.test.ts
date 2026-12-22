import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdaptChange } from "@wydolni/core/plan-adapt";
import { catalogUnitId, type PlanDayRow } from "@wydolni/data/plan";

const update = vi.fn<(id: string, patch: Record<string, unknown>) => Promise<void>>(async () => undefined);
vi.mock("./data", () => ({ repos: () => ({ plan: { applyPatches: async (items: { row: PlanDayRow; patch: Record<string, unknown> }[]) => items.forEach((i) => void update(i.row.id, i.patch)) } }) }));

import { applyChanges, changeText, toAdaptDay } from "./adapt";

const row = (over: Partial<PlanDayRow> = {}): PlanDayRow =>
  ({
    id: "d1",
    day: "2026-12-08",
    status: "planned",
    race_id: null,
    catalog_unit_id: null,
    title: "Tempo 8 km",
    description: "old description",
    planned_distance_m: 8000,
    planned_duration_s: null,
    athlete_note: null,
    intensity: "hard",
    hr_limit: 170,
    ...over,
  }) as unknown as PlanDayRow;

beforeEach(() => update.mockClear());

describe("toAdaptDay", () => {
  it("maps a planned run row (km from metres, missing duration → 0)", () => {
    expect(toAdaptDay(row())).toMatchObject({ id: "d1", date: "2026-12-08", unit: null, distanceKm: 8, durationS: 0, kind: "run", status: "planned" });
  });

  it("marks a race row (race id, no catalog unit) as race and decodes the catalog unit otherwise", () => {
    expect(toAdaptDay(row({ race_id: "r1" })).kind).toBe("race");
    const withUnit = toAdaptDay(row({ race_id: "r1", catalog_unit_id: catalogUnitId("E4") }));
    expect(withUnit.kind).toBe("run");
    expect(withUnit.unit).toBe("E4");
  });
});

describe("changeText", () => {
  const move: AdaptChange = { id: "d1", date: "2026-12-08", action: "move", toDate: "2026-12-10", reason: "missedMove" };

  it("uses the row title and gives one sentence without leftover placeholders", () => {
    const text = changeText(move, row());
    expect(text).toContain("Tempo 8 km");
    expect(text).not.toMatch(/\{\w+\}|undefined/);
  });

  it("falls back to the amount when the row has no title, and works without a row", () => {
    expect(changeText({ ...move, action: "skip" } as AdaptChange, row({ title: null }))).toContain("8 km");
    expect(() => changeText(move, undefined)).not.toThrow();
  });

  it("states the new amount for ease and shorten", () => {
    const ease: AdaptChange = { id: "d1", date: "2026-12-08", action: "ease", unit: "E4", distanceKm: 6, durationS: 0, reason: "tiredQuality" };
    expect(changeText(ease, row())).toContain("6 km");
    const shorten: AdaptChange = { id: "d1", date: "2026-12-08", action: "shorten", distanceKm: 0, durationS: 1800, reason: "tiredLong" };
    expect(changeText(shorten, row())).toContain("30 min");
  });
});

describe("applyChanges", () => {
  const base = { id: "d1", date: "2026-12-08" } as const;

  it("skips unknown rows and keep, returning the number of changed days", async () => {
    const n = await applyChanges(
      [
        { ...base, action: "keep", reason: "illReturn" },
        { id: "missing", date: "2026-12-08", action: "skip", reason: "illRest" },
      ],
      [row()],
    );
    expect(n).toBe(0);
    expect(update).not.toHaveBeenCalled();
  });

  it("skip marks the day skipped; move changes the date", async () => {
    expect(await applyChanges([{ ...base, action: "skip", reason: "illRest" }], [row()])).toBe(1);
    expect(update).toHaveBeenLastCalledWith("d1", expect.objectContaining({ status: "skipped" }));
    await applyChanges([{ ...base, action: "move", toDate: "2026-12-10", reason: "missedMove" }], [row()]);
    expect(update).toHaveBeenLastCalledWith("d1", expect.objectContaining({ day: "2026-12-10" }));
  });

  it("ease swaps in the catalog unit, clears the stale description/intensity and stores km as metres", async () => {
    await applyChanges([{ ...base, action: "ease", unit: "E4", distanceKm: 6.25, durationS: 0, reason: "tiredQuality" }], [row()]);
    expect(update).toHaveBeenCalledWith(
      "d1",
      expect.objectContaining({ catalog_unit_id: catalogUnitId("E4"), title: null, description: null, planned_distance_m: 6250, planned_duration_s: null, intensity: null, hr_limit: null }),
    );
  });

  it("minimum sets a duration-only session and keeps the unit when none is given", async () => {
    await applyChanges([{ ...base, action: "minimum", unit: null, durationS: 600, reason: "breakReturn" }], [row()]);
    const patch = update.mock.calls[0]?.[1];
    expect(patch).toMatchObject({ planned_distance_m: null, planned_duration_s: 600, description: null, intensity: null });
    expect(patch).not.toHaveProperty("catalog_unit_id");
  });

  it("shorten keeps the old value when the new one is zero", async () => {
    await applyChanges([{ ...base, action: "shorten", distanceKm: 0, durationS: 1800, reason: "tiredLong" }], [row({ planned_duration_s: 3600 })]);
    expect(update).toHaveBeenCalledWith("d1", expect.objectContaining({ planned_distance_m: 8000, planned_duration_s: 1800, title: null }));
  });

  it("keeps the athlete's own note instead of the generated one", async () => {
    await applyChanges([{ ...base, action: "skip", reason: "illRest" }], [row({ athlete_note: "my note" })]);
    expect(update).toHaveBeenCalledWith("d1", expect.objectContaining({ athlete_note: "my note" }));
  });
});
