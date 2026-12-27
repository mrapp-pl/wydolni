import { describe, expect, it } from "vitest";
import { addDays, dayRange } from "./calendar";
import { restingHrElevated } from "./signal-baseline";
import { trendsObservations, weekObservations } from "./week-observations";
import type { TrendDay } from "./trends";

const today = "2026-12-16";
const base = (n = 28, bpm = 50) => dayRange(addDays(today, -7), n).map((day) => ({ day, resting_hr: bpm }));
const last = (values: (number | null)[]) => values.map((v, i) => ({ day: addDays(today, i - values.length + 1), resting_hr: v }));

describe("restingHrElevated (#2110)", () => {
  it("counts days in a row at least 3 bpm above the usual, with their mean", () => {
    expect(restingHrElevated([...base(), ...last([50, 50, 50, 55, 56, 57, 56])], today)).toEqual({ days: 4, avgBpm: 56, usualBpm: 50 });
    expect(restingHrElevated([...base(), ...last([52, 52, 52, 52])], today)).toBeNull();
  });

  it("two days are not enough, a gap ends the run, and today may still be empty", () => {
    expect(restingHrElevated([...base(), ...last([50, 50, 56, 56])], today)).toBeNull();
    expect(restingHrElevated([...base(), ...last([56, 56, null, 56, 56])], today)).toBeNull();
    expect(restingHrElevated([...base(), ...last([56, 56, 56, null])], today)?.days).toBe(3);
    expect(restingHrElevated([...base(), ...last([56, 56, 56, null, null])], today)).toBeNull();
  });

  it("needs 14 baseline days, and a restless baseline raises the threshold to 1 SD", () => {
    expect(restingHrElevated([...base(13), ...last([56, 56, 56])], today)).toBeNull();
    expect(restingHrElevated([...base(14), ...last([56, 56, 56])], today)).not.toBeNull();
    const noisy = base().map((r, i) => ({ ...r, resting_hr: i % 2 ? 44 : 56 }));
    expect(restingHrElevated([...noisy, ...last([55, 55, 55])], today)).toBeNull();
    expect(restingHrElevated([...noisy, ...last([57, 57, 57])], today)?.usualBpm).toBe(50);
  });
});

describe("weekObservations: elevated resting HR only with a second signal", () => {
  const rhrElevated = { days: 4, avgBpm: 56, usualBpm: 50 };
  const sleepShort = { avgHours: 6.2, usualHours: 7.4, diffMin: 72 };
  const rules = (input: object) => weekObservations({ loggedDays: 7, ...input }).map((o) => o.rule);

  it("says nothing on its own", () => {
    expect(rules({ rhrElevated })).toEqual([]);
    expect(rules({ rhrElevated, hrvBelow: false, acuteChronic: 1.1 })).toEqual(["LOAD_STEADY"]);
  });

  it("names the second signal and does not repeat the sleep note", () => {
    expect(weekObservations({ loggedDays: 7, rhrElevated, sleepShort })).toEqual([
      { rule: "RHR_ELEVATED_SLEEP", messageKey: "weekObs.RHR_ELEVATED_SLEEP", params: { days: 4, avgBpm: 56, usualBpm: 50, diffMin: 72 } },
    ]);
    expect(rules({ rhrElevated, hrvBelow: true })).toEqual(["RHR_ELEVATED_HRV"]);
    expect(rules({ rhrElevated, acuteChronic: 1.8 })).toEqual(["LOAD_SPIKE", "RHR_ELEVATED_LOAD"]);
    expect(rules({ sleepShort })).toEqual(["SLEEP_SHORT"]);
    expect(rules({ hrvBelow: true })).toEqual([]);
  });

  it("keeps the cap of three notes", () => {
    expect(rules({ rhrElevated, sleepShort, acuteChronic: 1.8, hardDayPairs: 2, trainingStreak: 9 })).toEqual(["LOAD_SPIKE", "HARD_DAYS_BACK_TO_BACK", "NO_REST_DAYS"]);
  });

  it("is wired into the Trends report from the daily rows", () => {
    const days = (sleepHours: (recent: boolean) => number, hrv: (recent: boolean) => number): TrendDay[] =>
      dayRange(today, 70).map((day) => {
        const recent = day > addDays(today, -7);
        return { day, rhr: recent ? 56 : 50, sleepHours: sleepHours(recent), hrv: hrv(recent) };
      });
    const obs = (d: TrendDay[]) => trendsObservations({ days: d, runs: [], today }).map((o) => o.rule);
    expect(obs(days(() => 7.5, () => 60))).toEqual([]);
    expect(obs(days((r) => (r ? 6 : 7.5), () => 60))).toContain("RHR_ELEVATED_SLEEP");
    expect(obs(days(() => 7.5, (r) => (r ? 45 : 60)))).toEqual(["RHR_ELEVATED_HRV"]);
  });
});
