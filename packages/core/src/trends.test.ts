import { describe, expect, it } from "vitest";
import { addDays, dayRange } from "./calendar";
import { adaptiveTdee } from "./adaptive-tdee";
import { tdeeEstimateView, buildTrendSeries, comparePeriods, compareGroups, periodComparisonView, rollingMean, summarize, trendInsights, weeklyBarsLabel, weeklyBarsView, weeklyMeans, type TrendDay } from "./trends";

describe("rollingMean", () => {
  it("średnia z dni z pomiarem, min. 3 pomiary w oknie", () => {
    expect(rollingMean([1, 2, 3, null, 5], 3, 2)).toEqual([null, 1.5, 2, 2.5, 4]);
    expect(rollingMean([1, null, null], 7, 3)).toEqual([null, null, null]);
  });
});

describe("weeklyMeans", () => {
  it("średnie tygodni z pominięciem braków", () => {
    expect(weeklyMeans([1, 2, 3, null, null, null, null, null, null, null, null, null, null, null, 10])).toEqual([2, null, 10]);
  });
});

describe("summarize", () => {
  it("pierwsza, ostatnia, średnia z pominięciem braków", () => {
    expect(summarize([null, 2, 4, null])).toEqual({ count: 2, average: 3, min: 2, max: 4, first: 2, last: 4 });
    expect(summarize([]).average).toBeNull();
  });
});

describe("buildTrendSeries", () => {
  const end = "2026-11-02";
  const days: TrendDay[] = dayRange(end, 40).map((day, i) => ({ day, weightKg: 80 - i * 0.05, intakeKcal: 2000, steps: 9000, sleepHours: 7 }));

  it("4 tygodnie = 28 dni, średnia 7-dniowa liczona także z dni sprzed zakresu", () => {
    const s = buildTrendSeries(days, { end, weeks: 4 });
    expect(s.days).toHaveLength(28);
    expect(s.days[0]).toBe(addDays(end, -27));
    expect(s.weightAvg7[0]).not.toBeNull();
    expect(s.values.steps.every((v) => v === 9000)).toBe(true);
    expect(s.values.mood.every((v) => v === null)).toBe(true);
    expect(s.tdeeWeekly).toHaveLength(4);
    expect(s.tdeeWeekly[3]!.day).toBe(end);
    expect(s.summary.weightKg.last).toBeCloseTo(80 - 39 * 0.05, 6);
    expect(s.weightAvgChangeKg!).toBeCloseTo(-27 * 0.05, 6);
  });

  it("TDEE tygodniowe: brak danych i wzoru → null", () => {
    const s = buildTrendSeries([], { end, weeks: 4 });
    expect(s.tdeeWeekly.every((w) => w.tdee === null && w.source === "none")).toBe(true);
  });
});

describe("zależności", () => {
  // 30 dni: co trzecia noc krótka (5,5 h, wpis dnia przebudzenia) → tego ranka RHR +4 i HRV −8, a nastrój −1 (#2161).
  const days: TrendDay[] = dayRange("2026-11-02", 30).map((day, i) => {
    const short = i % 3 === 0;
    return {
      day,
      sleepHours: short ? 5.5 : 7.5,
      rhr: short ? 52 : 48,
      hrv: short ? 62 : 70,
      mood: short ? 3 : 4,
      steps: i % 2 === 0 ? 10000 : 4000,
      energy: i % 2 === 0 ? 4 : 3,
    };
  });

  it("compareGroups: poranek po krótkiej nocy (ten sam wpis dnia)", () => {
    const c = compareGroups(days, { condition: (d) => (d.sleepHours ?? 0) < 6.5, metric: "rhr" })!;
    expect(c.meanYes).toBe(52);
    expect(c.meanNo).toBe(48);
    expect(c.diff).toBe(4);
  });

  it("za mało dni w grupie → null", () => {
    expect(compareGroups(days.slice(0, 6), { condition: (d) => (d.sleepHours ?? 0) < 6.5, metric: "rhr" })).toBeNull();
  });

  it("trendInsights: komunikaty po polsku z liczbami", () => {
    const insights = trendInsights(days);
    expect(insights.map((i) => i.code)).toEqual(["SLEEP_SHORT_RHR", "SLEEP_SHORT_HRV", "SLEEP_SHORT_MOOD", "STEPS_ENERGY"]);
    expect(insights[0]!.message).toBe(
      "Po nocach krótszych niż 6,5 h tętno spoczynkowe następnego dnia jest średnio o 4 ud./min wyższe (10 takich nocy).",
    );
    expect(insights[1]!.message).toContain("o 8 ms niższe");
  });

  it("wartości z dnia po poranku nie są przypisywane tej nocy (#2161)", () => {
    // RHR i HRV zmieniają się dopiero dobę po poranku, który nastąpił po krótkiej nocy: to nie jest skutek tej nocy.
    const late = days.map((d, i) => ({ ...d, rhr: i % 3 === 1 ? 52 : 48, hrv: i % 3 === 1 ? 62 : 70 }));
    const rhr = compareGroups(late, { condition: (d) => (d.sleepHours ?? 0) < 6.5, metric: "rhr" })!;
    expect(rhr.meanYes).toBe(48);
    expect(trendInsights(late).find((i) => i.code === "SLEEP_SHORT_RHR")?.message).toContain("niższe");
  });

  it("bez wyraźnej różnicy — brak komunikatu", () => {
    const flat = days.map((d) => ({ ...d, rhr: 48, hrv: 70, mood: 4, energy: 3 }));
    expect(trendInsights(flat)).toEqual([]);
  });
});

describe("comparePeriods", () => {
  const end = "2026-11-28";
  const mk = (sleep: (i: number) => number | null): TrendDay[] =>
    dayRange(end, 56).map((day, i) => ({ day, sleepHours: sleep(i) }));

  it("porównuje 4 ostatnie tygodnie z 4 wcześniejszymi", () => {
    // dayRange kończy się na `end`: i < 28 to poprzedni okres, i >= 28 bieżący
    const days = mk((i) => (i < 28 ? 6 : 7));
    const r = comparePeriods(days, "sleepHours", { end, weeks: 4 });
    expect(r).toEqual({ current: 7, previous: 6, delta: 1 });
  });

  it("null przy zbyt małej liczbie pomiarów w którymkolwiek okresie", () => {
    const days = mk((i) => (i < 27 ? null : 7));
    expect(comparePeriods(days, "sleepHours", { end, weeks: 4 })).toBeNull();
    expect(comparePeriods([], "sleepHours", { end, weeks: 4 })).toBeNull();
  });

  it("ignoruje dni spoza dwóch okresów i wartości nieskończone", () => {
    const days = [...mk((i) => (i < 28 ? 6 : 7)), { day: addDays(end, -80), sleepHours: 100 }, { day: end, sleepHours: Infinity }];
    expect(comparePeriods(days, "sleepHours", { end, weeks: 4 })?.delta).toBe(1);
  });

  it("nieprawidłowa liczba tygodni daje null", () => {
    expect(comparePeriods(mk(() => 7), "sleepHours", { end, weeks: 0 })).toBeNull();
    expect(comparePeriods(mk(() => 7), "sleepHours", { end, weeks: NaN })).toBeNull();
  });
});

describe("weeklyBarsLabel", () => {
  const text = {
    format: (v: number) => `${v} kg`,
    noData: "–",
    item: (n: number, value: string) => `${n}: ${value}`,
    whole: (weeks: string) => `Waga, ${weeks}`,
  };
  it("lists weeks oldest first with units and marks null weeks", () => {
    expect(weeklyBarsLabel([70.5, null, 69], text)).toBe("Waga, 1: 70.5 kg; 2: –; 3: 69 kg");
  });
  it("handles the no-data case", () => {
    expect(weeklyBarsLabel([], text)).toBe("Waga, ");
    expect(weeklyBarsLabel([null], text)).toBe("Waga, 1: –");
  });
});

describe("tdeeEstimateView", () => {
  const day0 = "2026-11-01";
  const dense = Array.from({ length: 28 }, (_, i) => ({ day: addDays(day0, i), weightKg: 80 - i * 0.02, intakeKcal: 2400 }));

  it("own data: rounded value with a range", () => {
    const v = tdeeEstimateView(adaptiveTdee(dense, { end: addDays(day0, 27), formulaTdee: 2500 }));
    expect(["adaptive", "blended"]).toContain(v.source);
    expect(v.state).toBe("estimate");
    expect(Number.isInteger(v.value)).toBe(true);
    expect(v.low).not.toBeNull();
    expect(v.high).not.toBeNull();
  });

  it("too little data falls back to the labelled formula value without a range", () => {
    const v = tdeeEstimateView(adaptiveTdee([], { end: day0, formulaTdee: 2500 }));
    expect(v).toMatchObject({ state: "estimate", source: "formula", value: 2500, low: null, high: null });
    expect(v.missing.weighIns).toBeGreaterThan(0);
  });

  it("no data and no formula: no number", () => {
    const v = tdeeEstimateView(adaptiveTdee([], { end: day0 }));
    expect(v).toMatchObject({ state: "not-enough-data", value: null, source: "none" });
  });
});

describe("weeklyBarsView", () => {
  it("scales min to max and reports first, last and change", () => {
    const v = weeklyBarsView([70, null, 75, 72]);
    expect(v.flat).toBe(false);
    expect(v.fractions).toEqual([0, null, 1, 0.4]);
    expect([v.first, v.last, v.change]).toEqual([70, 72, 2]);
  });
  it("draws a range under 3% of the mean flat", () => {
    const v = weeklyBarsView([80, 80.2, 79.9, 80.1]);
    expect(v.flat).toBe(true);
    expect(v.fractions).toEqual([0.5, 0.5, 0.5, 0.5]);
  });
  it("handles empty, single and all-null series", () => {
    expect(weeklyBarsView([null, null])).toMatchObject({ flat: true, first: null, change: null });
    expect(weeklyBarsView([5])).toMatchObject({ flat: true, first: 5, last: 5, change: null });
  });
});

describe("periodComparisonView", () => {
  it("hides the line when the comparison is missing", () => {
    expect(periodComparisonView(null, 1)).toBeNull();
  });
  it("says 'same' when the rounded delta is zero", () => {
    expect(periodComparisonView({ current: 70.04, previous: 70, delta: 0.04 }, 1)).toEqual({ kind: "same" });
    expect(periodComparisonView({ current: 69.96, previous: 70, delta: -0.04 }, 1)).toEqual({ kind: "same" });
  });
  it("returns the rounded signed delta otherwise", () => {
    expect(periodComparisonView({ current: 71, previous: 70, delta: 1.04 }, 1)).toEqual({ kind: "delta", delta: 1 });
    expect(periodComparisonView({ current: 69, previous: 70, delta: -1.26 }, 1)).toEqual({ kind: "delta", delta: -1.3 });
  });
  it("is hidden end to end with fewer than COMPARISON_MIN_COUNT points in a period", () => {
    const days = [{ day: "2026-12-06", steps: 1000 }, { day: "2026-12-05", steps: 2000 }] as TrendDay[];
    expect(periodComparisonView(comparePeriods(days, "steps", { end: "2026-12-07", weeks: 1 }), 0)).toBeNull();
  });
});

describe("open day", () => {
  const today = "2026-12-23";
  const days = Array.from({ length: 56 }, (_, i) => ({ day: addDays(today, -i), weightKg: 65, intakeKcal: i === 0 ? 400 : 2400, steps: i === 0 ? 900 : 9000 }));

  it("today's growing counts stay out of the averages, today's weight stays in", () => {
    const s = buildTrendSeries(days, { end: today, weeks: 4, today });
    expect(s.summary.intakeKcal).toMatchObject({ average: 2400, min: 2400, count: 27 });
    expect(s.summary.steps.average).toBe(9000);
    expect(s.summary.weightKg.count).toBe(28);
    expect(comparePeriods(days, "intakeKcal", { end: today, weeks: 4, today })?.delta).toBe(0);
  });
});
