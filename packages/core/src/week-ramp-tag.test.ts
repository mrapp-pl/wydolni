import { describe, expect, it } from "vitest";
import { RAMP_TAG_MIN_WEEKS, plannedLoadChangePct, plannedWeekLoad, upcomingWeekTag } from "./week-ramp-tag";

describe("upcomingWeekTag", () => {
  it("tags a third rise of more than 10% in a row as ramping", () => {
    expect(upcomingWeekTag([100, 115, 130], 150)).toBe("ramping");
  });

  it("does not tag when the planned rise is below 10%", () => {
    expect(upcomingWeekTag([100, 115, 130], 140)).toBeNull();
  });

  it("does not tag when an earlier week was a clear deload", () => {
    expect(upcomingWeekTag([200, 100, 115, 130], 150)).toBeNull();
  });

  it("tags a planned week at least 15% below the last finished week as lighter", () => {
    expect(upcomingWeekTag([120, 100, 130], 110)).toBe("lighter");
    expect(upcomingWeekTag([120, 100, 130], 111)).toBeNull();
  });

  it("stays silent with fewer than 3 finished weeks with data", () => {
    expect(RAMP_TAG_MIN_WEEKS).toBe(3);
    expect(upcomingWeekTag([100, 115], 200)).toBeNull();
    expect(upcomingWeekTag([null, 115, 130], 200)).toBeNull();
    expect(upcomingWeekTag([100, 0, 130], 200)).toBeNull();
  });

  it("stays silent without a planned load", () => {
    expect(upcomingWeekTag([100, 115, 130], null)).toBeNull();
    expect(upcomingWeekTag([100, 115, 130], 0)).toBeNull();
    expect(upcomingWeekTag([100, 115, 130], Number.NaN)).toBeNull();
  });
});

describe("plannedWeekLoad", () => {
  const day = (durationS: number | null, extra: { unitCode?: string; race?: boolean } = {}) => ({ date: "2026-12-08", durationS, ...extra });

  it("is null for an empty week", () => {
    expect(plannedWeekLoad([])).toBeNull();
  });

  it("sums minutes × estimated RPE (default RPE 4 without a unit)", () => {
    expect(plannedWeekLoad([day(3600), day(1800)])).toBe(Math.round(60 * 4 + 30 * 4));
  });

  it("uses the race RPE for race days", () => {
    expect(plannedWeekLoad([day(3600, { race: true })])).toBe(60 * 9);
  });

  it("is null when any planned session has no duration (no guessing)", () => {
    expect(plannedWeekLoad([day(3600), day(null)])).toBeNull();
    expect(plannedWeekLoad([day(0)])).toBeNull();
  });
});

describe("plannedLoadChangePct", () => {
  it("is the rounded percentage change vs the last finished week", () => {
    expect(plannedLoadChangePct([100, 115, 130], 150)).toBe(15);
    expect(plannedLoadChangePct([120, 100, 130], 110)).toBe(-15);
    expect(plannedLoadChangePct([100, 100, 100], 100)).toBe(0);
  });

  it("stays silent with thin history or an unknown planned load", () => {
    expect(plannedLoadChangePct([100, 115], 150)).toBeNull();
    expect(plannedLoadChangePct([null, 115, 130], 150)).toBeNull();
    expect(plannedLoadChangePct([100, 115, 130], null)).toBeNull();
    expect(plannedLoadChangePct([100, 115, 130], 0)).toBeNull();
    expect(plannedLoadChangePct([100, 115, 130], Number.NaN)).toBeNull();
  });
});
