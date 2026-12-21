import { describe, expect, it } from "vitest";
import { dataFreshness, updatedClock } from "./data-freshness";

const T = 1_700_000_000_000;

describe("dataFreshness", () => {
  it("is 'now' under a minute and for a clock set back", () => {
    expect(dataFreshness(T, T + 59_999)).toEqual({ kind: "now" });
    expect(dataFreshness(T, T - 5_000)).toEqual({ kind: "now" });
  });
  it("counts whole minutes up to an hour", () => {
    expect(dataFreshness(T, T + 60_000)).toEqual({ kind: "minutes", count: 1 });
    expect(dataFreshness(T, T + 59 * 60_000 + 59_000)).toEqual({ kind: "minutes", count: 59 });
  });
  it("counts whole hours up to a day, then 'earlier'", () => {
    expect(dataFreshness(T, T + 3_600_000)).toEqual({ kind: "hours", count: 1 });
    expect(dataFreshness(T, T + 23.9 * 3_600_000)).toEqual({ kind: "hours", count: 23 });
    expect(dataFreshness(T, T + 24 * 3_600_000)).toEqual({ kind: "earlier" });
  });
  it("treats non-finite input as 'earlier'", () => {
    expect(dataFreshness(Number.NaN, T)).toEqual({ kind: "earlier" });
  });
});

describe("updatedClock", () => {
  it("formats HH:MM in Europe/Warsaw (winter UTC+1, summer UTC+2)", () => {
    expect(updatedClock(Date.UTC(2026, 11, 8, 13, 5))).toBe("14:05");
    expect(updatedClock(Date.UTC(2026, 6, 8, 13, 5))).toBe("15:05");
  });
  it("rolls past midnight local time and pads", () => {
    expect(updatedClock(Date.UTC(2026, 11, 8, 23, 7))).toBe("00:07");
  });
  it("is null for non-finite input", () => {
    expect(updatedClock(Number.NaN)).toBeNull();
    expect(updatedClock(Number.POSITIVE_INFINITY)).toBeNull();
  });
});
