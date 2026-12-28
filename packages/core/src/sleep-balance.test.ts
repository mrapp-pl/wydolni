import { describe, expect, it } from "vitest";
import { shortSleepBeforeHard, sleepBalance, sleepNightBars, sleepStripSlots } from "./sleep-balance";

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

describe("shortSleepBeforeHard", () => {
  const T = "2026-12-06";
  const hard = { kind: "run" as const, unit: "K3" };
  const longRun = { kind: "run" as const, unit: "D5" };
  const easy = { kind: "run" as const, unit: "E4" };
  const nights = (usual: number, n: number, last: number | null) => [
    ...(last === null ? [] : [d(T, last)]),
    ...Array.from({ length: n }, (_, i) => d(`2026-12-${String(5 - i).padStart(2, "0")}`, usual)),
  ];
  it("speaks for a hard or long session after a clearly short night", () => {
    expect(shortSleepBeforeHard(hard, nights(7.5, 10, 5.5), T, "normal")).toEqual({ sleptHours: 5.5, usualHours: 7.5 });
    expect(shortSleepBeforeHard(longRun, nights(7.5, 10, 5.5), T, "normal")).not.toBeNull();
  });
  it("fires exactly on the threshold, not just under it", () => {
    expect(shortSleepBeforeHard(hard, nights(7.5, 10, 6), T, "normal")).not.toBeNull();
    expect(shortSleepBeforeHard(hard, nights(7.5, 10, 6.1), T, "normal")).toBeNull();
  });
  it("stays quiet with thin data, no sleep logged, or an easy or missing session", () => {
    expect(shortSleepBeforeHard(hard, nights(7.5, 6, 5), T, "normal")).toBeNull();
    expect(shortSleepBeforeHard(hard, nights(7.5, 10, null), T, "normal")).toBeNull();
    expect(shortSleepBeforeHard(easy, nights(7.5, 10, 5), T, "normal")).toBeNull();
    expect(shortSleepBeforeHard(null, nights(7.5, 10, 5), T, "normal")).toBeNull();
  });
  it("leaves the advice to the verdict when readiness is already lower", () => {
    expect(shortSleepBeforeHard(hard, nights(7.5, 10, 5.5), T, "easy")).toBeNull();
    expect(shortSleepBeforeHard(longRun, nights(7.5, 10, 5.5), T, "rest")).toBeNull();
  });
  it("ignores unlogged nights and works across the autumn clock change", () => {
    const dst = "2026-10-26";
    const rows = [d(dst, 5.5), ...Array.from({ length: 10 }, (_, i) => d(`2026-10-${String(25 - i).padStart(2, "0")}`, 7.5)), d("2026-10-20", null)];
    expect(shortSleepBeforeHard(hard, rows, dst, "normal")).toEqual({ sleptHours: 5.5, usualHours: 7.5 });
  });
});
