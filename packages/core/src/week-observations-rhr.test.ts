import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { restingHrElevated, trendsObservations, weekObservations } from "./week-observations";

const TODAY = "2026-12-15";
/** Resting HR per day, index 0 = TODAY; 35 days with a steady 50 bpm before the given recent values. */
function days(recent: readonly (number | null)[], sleepHours: number | null = 8) {
  const values = [...recent, ...Array.from({ length: 35 - recent.length }, () => 50)];
  return values.map((rhr, i) => ({ day: addDays(TODAY, -i), rhr, sleepHours }));
}

describe("restingHrElevated", () => {
  it("counts consecutive days at least 3 bpm (or 1 SD) above the usual", () => {
    expect(restingHrElevated(days([55, 54, 53, 50]), TODAY)).toEqual({ days: 3, usualBpm: 50 });
  });

  it("a missing or normal day ends the streak; two days are not enough", () => {
    expect(restingHrElevated(days([55, 54, null, 55]), TODAY)).toBeNull();
    expect(restingHrElevated(days([55, 52, 55, 55]), TODAY)).toBeNull();
  });

  it("starts from yesterday when today has no value yet", () => {
    expect(restingHrElevated(days([null, 55, 55, 55]), TODAY)).toEqual({ days: 3, usualBpm: 50 });
  });

  it("needs 14 baseline days", () => {
    const thin = days([55, 55, 55, 55]).slice(0, 18);
    expect(restingHrElevated(thin, TODAY)).toBeNull();
  });
});

describe("RHR_ELEVATED observation — never on resting HR alone", () => {
  const rhrElevated = { days: 4, usualBpm: 50 };
  it("silent without a second signal", () => {
    expect(weekObservations({ loggedDays: 7, rhrElevated }).map((o) => o.rule)).toEqual([]);
  });

  it("fires with short sleep, a load spike or an HRV week below the usual band", () => {
    const sleepShort = { avgHours: 6.5, usualHours: 7.6, diffMin: 66 };
    expect(weekObservations({ loggedDays: 7, rhrElevated, sleepShort }).map((o) => o.rule)).toEqual(["RHR_ELEVATED", "SLEEP_SHORT"]);
    expect(weekObservations({ loggedDays: 7, rhrElevated, acuteChronic: 1.7 }).map((o) => o.rule)).toEqual(["LOAD_SPIKE", "RHR_ELEVATED"]);
    expect(weekObservations({ loggedDays: 7, rhrElevated, hrvBelow: true })).toEqual([
      { rule: "RHR_ELEVATED", messageKey: "weekObs.RHR_ELEVATED", params: { days: 4, usualBpm: 50 } },
    ]);
  });

  it("trendsObservations wires it from the daily rows", () => {
    // 4 elevated days + a week of short sleep against 8 h before
    const rows = days([56, 56, 56, 56]).map((d, i) => ({ ...d, sleepHours: i < 7 ? 6.5 : 8 }));
    const rules = trendsObservations({ days: rows, runs: [], today: TODAY }).map((o) => o.rule);
    expect(rules).toContain("RHR_ELEVATED");
    const alone = days([56, 56, 56, 56]);
    expect(trendsObservations({ days: alone, runs: [], today: TODAY }).map((o) => o.rule)).not.toContain("RHR_ELEVATED");
  });
});
