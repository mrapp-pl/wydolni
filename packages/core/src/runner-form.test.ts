import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { type FormRun, runnerForm } from "./runner-form";
import { resolveHrZones } from "./zones";

const today = "2026-12-16";
const zones = resolveHrZones({ hrmax: 190 });
/** Years of watch data: five easy runs and one hard run a week, heart rate and cadence, no rating or workout type. */
const imported = (days: number): FormRun[] =>
  Array.from({ length: days }, (_, back) => back)
    .filter((back) => back % 7 !== 3)
    .map((back) => {
      const hard = back % 7 === 0;
      const pace = (hard ? 270 : 345) + Math.min(back, 140) * 0.4;
      return { date: addDays(today, -back), distanceKm: 10, durationS: pace * 10, source: "fit", sport: "run", avgHr: hard ? 172 : 135, avgCadence: 170 };
    });

describe("runnerForm", () => {
  it("dense watch data without ratings gives every part, from heart-rate zones", () => {
    const form = runnerForm(imported(900), today, zones)!;
    expect(form.efficiency).toMatchObject({ change: { kind: "higher" } });
    expect(form.efficiency!.runs).toBeGreaterThan(30);
    expect(form.efficiency!.last.paceSecPerKm).toBeLessThan(form.efficiency!.first.paceSecPerKm);
    expect(form.cadence).toMatchObject({ currentSpm: 170, change: 0 });
    expect(form.hint).toBeNull();
  });

  it("the same data without zones asks for zones instead of guessing which runs were easy", () => {
    const form = runnerForm(imported(900), today, null)!;
    expect(form.efficiency).toBeNull();
    expect(form.hint).toBe("zones");
  });

  it("sparse data: a hint; no recent run, no heart rate or only Strava rows: nothing at all", () => {
    expect(runnerForm(imported(10), today, zones)).toEqual({ efficiency: null, cadence: null, hint: "runs" });
    expect(runnerForm([], today, zones)).toBeNull();
    expect(runnerForm([{ date: addDays(today, -2), distanceKm: 10, durationS: 3000 }], today, zones)).toBeNull();
    expect(runnerForm([{ date: addDays(today, -200), distanceKm: 10, durationS: 3000 }], today, zones)).toBeNull();
    expect(runnerForm(imported(900).map((r) => ({ ...r, source: "strava" })), today, zones)).toBeNull();
  });
});
