import { describe, expect, it } from "vitest";
import { sleepBalance, sleepNightBars, sleepStripSlots } from "./sleep-balance";

const TODAY = "2026-12-06";
const d = (day: string, sleepHours: number | null | undefined) => ({ day, sleepHours });
const history = (h: number, n = 10) => Array.from({ length: n }, (_, i) => d(`2026-11-${String(20 - i).padStart(2, "0")}`, h));

describe("sleepBalance", () => {
  it("returns null with fewer than 4 logged nights", () => {
    expect(sleepBalance([d("2026-12-06", 7), d("2026-12-05", 7), d("2026-12-04", 7), ...history(7)], TODAY)).toBeNull();
    expect(sleepBalance([], TODAY, 7.5)).toBeNull();
  });

  it("skips unlogged and implausible nights instead of counting them as 0", () => {
    const days = [d("2026-12-06", 7), d("2026-12-05", null), d("2026-12-04", 7), d("2026-12-03", undefined), d("2026-12-02", 7), d("2026-12-01", 0), d("2026-11-30", 7), ...history(8)];
    const r = sleepBalance(days, TODAY);
    expect(r?.nights).toBe(4);
    expect(r?.totalHours).toBe(28);
    expect(r?.balanceHours).toBe(-4);
  });

  it("uses the 28-day median before the window as the usual", () => {
    const days = [d("2026-12-06", 7), d("2026-12-05", 6), d("2026-12-04", 8), d("2026-12-03", 6.5), ...history(7.5)];
    const r = sleepBalance(days, TODAY);
    expect(r?.targetHours).toBe(7.5);
    expect(r?.fromTarget).toBe(false);
    expect(r?.balanceHours).toBe(-2.5);
    expect(r?.perNight.map((n) => n.diffHours)).toEqual([-1, 0.5, -1.5, -0.5]);
  });

  it("is null without history and without an explicit target", () => {
    const days = [d("2026-12-06", 7), d("2026-12-05", 7), d("2026-12-04", 7), d("2026-12-03", 7), ...history(7, 4)];
    expect(sleepBalance(days, TODAY)).toBeNull();
  });

  it("an explicit target works without history", () => {
    const days = [d("2026-12-06", 8), d("2026-12-05", 8), d("2026-12-04", 8), d("2026-12-03", 8)];
    const r = sleepBalance(days, TODAY, 7.5);
    expect(r?.fromTarget).toBe(true);
    expect(r?.balanceHours).toBe(2);
  });

  it("ignores future days and a bad target", () => {
    const days = [d("2026-12-07", 12), d("2026-12-06", 7), d("2026-12-05", 7), d("2026-12-04", 7), d("2026-12-03", 7), ...history(7)];
    expect(sleepBalance(days, TODAY)?.nights).toBe(4);
    expect(sleepBalance(days, TODAY, Number.NaN)?.targetHours).toBe(7);
  });
});

describe("sleepNightBars (#1854)", () => {
  it("scales to the largest gap but never below ±1 h", () => {
    const small = sleepNightBars({ perNight: [{ day: "2026-12-01", diffHours: 0.25 }, { day: "2026-12-02", diffHours: -0.5 }] });
    expect(small.map((b) => b.ratio)).toEqual([0.25, -0.5]);
    const big = sleepNightBars({ perNight: [{ day: "2026-12-01", diffHours: 2 }, { day: "2026-12-02", diffHours: -1 }] });
    expect(big.map((b) => b.ratio)).toEqual([1, -0.5]);
  });

  it("keeps order with gaps in data (only logged nights) and returns [] for none", () => {
    const b = sleepBalance(
      [
        ...[0, 1, 2, 3, 4].map((i) => ({ day: `2026-11-${10 + i}`, sleepHours: 7 })),
        { day: "2026-12-03", sleepHours: 6 },
        { day: "2026-12-05", sleepHours: 8 },
        { day: "2026-12-07", sleepHours: 7 },
        { day: "2026-12-09", sleepHours: 7 },
      ],
      "2026-12-09",
    )!;
    const bars = sleepNightBars(b);
    expect(bars.map((x) => x.day)).toEqual(["2026-12-03", "2026-12-05", "2026-12-07", "2026-12-09"]);
    expect(bars[0]!.ratio).toBe(-1);
    expect(sleepNightBars({ perNight: [] })).toEqual([]);
  });
});

describe("sleepStripSlots (#1922)", () => {
  it("returns one slot per day of the 7-day window, with unlogged nights as gaps (null, not 0)", () => {
    const b = sleepBalance(
      [
        ...[0, 1, 2, 3, 4].map((i) => ({ day: `2026-11-${10 + i}`, sleepHours: 7 })),
        { day: "2026-12-03", sleepHours: 6 },
        { day: "2026-12-05", sleepHours: 8 },
        { day: "2026-12-07", sleepHours: 7 },
        { day: "2026-12-09", sleepHours: 7 },
      ],
      "2026-12-09",
    )!;
    const slots = sleepStripSlots(b, "2026-12-09");
    expect(slots.map((s) => s.day)).toEqual(["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"]);
    expect(slots.map((s) => s.ratio)).toEqual([-1, null, 1, null, 0, null, 0]);
    expect(slots[1]!.diffHours).toBeNull();
  });

  it("ignores nights outside the window", () => {
    const slots = sleepStripSlots({ perNight: [{ day: "2026-11-01", diffHours: 1 }] }, "2026-12-09");
    expect(slots).toHaveLength(7);
    expect(slots.every((s) => s.ratio === null)).toBe(true);
  });
});
