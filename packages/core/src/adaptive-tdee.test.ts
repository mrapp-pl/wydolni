import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { ADAPTIVE, adaptiveTdee, tdeeConfidence, forecastDate, goalForecast, linearFit, weightTrendSeries, type EnergyDay } from "./adaptive-tdee";

/** Deterministyczny generator liczb pseudolosowych (mulberry32). */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Syntetyczne dni: prawdziwe TDEE `tdee`, spożycie `intake` ± szum dzienny 150 kcal, waga zgodna z bilansem
 * energii (7700 kcal/kg) + szum ±0,5 kg (woda, pora ważenia).
 */
function synthetic(opts: { days: number; tdee: number; intake: number; startKg: number; seed?: number; end?: string; skipIntake?: (i: number) => boolean }) {
  const random = rng(opts.seed ?? 1);
  const end = opts.end ?? "2026-11-02";
  const out: EnergyDay[] = [];
  let mass = opts.startKg;
  for (let i = 0; i < opts.days; i++) {
    const eaten = opts.intake + (random() - 0.5) * 300;
    out.push({
      day: addDays(end, i - opts.days + 1),
      weightKg: Math.round((mass + (random() - 0.5)) * 10) / 10,
      intakeKcal: opts.skipIntake?.(i) ? null : Math.round(eaten),
    });
    mass += (eaten - opts.tdee) / 7700;
  }
  return out;
}

describe("weightTrendSeries", () => {
  it("EMA 10%: dni bez pomiaru zachowują trend", () => {
    const s = weightTrendSeries([
      { day: "2026-11-01", weightKg: 80 },
      { day: "2026-11-03", weightKg: 81 },
    ]);
    expect(s.map((p) => p.day)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(s[1]).toEqual({ day: "2026-11-02", weightKg: null, trendKg: 80 });
    expect(s[2]!.trendKg).toBeCloseTo(80.1, 6);
  });

  it("pusty wejściowy zbiór", () => {
    expect(weightTrendSeries([])).toEqual([]);
  });
});

describe("linearFit", () => {
  it("prosta bez szumu: nachylenie dokładne, błąd 0", () => {
    const fit = linearFit([0, 1, 2, 3].map((x) => ({ x, y: 80 - 0.1 * x })))!;
    expect(fit.slope).toBeCloseTo(-0.1, 9);
    expect(fit.slopeSe).toBeCloseTo(0, 9);
    expect(fit.endValue).toBeCloseTo(79.7, 9);
  });
  it("za mało punktów → null", () => {
    expect(linearFit([{ x: 0, y: 1 }, { x: 1, y: 2 }])).toBeNull();
  });
});

describe("adaptiveTdee — dane syntetyczne z szumem wagi ±0,5 kg", () => {
  it("redukcja: prawdziwe TDEE 2500, spożycie 2000 → wynik w przedziale i blisko 2500", () => {
    const days = synthetic({ days: 42, tdee: 2500, intake: 2000, startKg: 82 });
    const r = adaptiveTdee(days, { end: "2026-11-02", formulaTdee: 2300 });
    expect(r.source).toBe("adaptive");
    expect(r.adaptive!).toBeGreaterThan(2350);
    expect(r.adaptive!).toBeLessThan(2650);
    expect(r.low!).toBeLessThan(2500);
    expect(r.high!).toBeGreaterThan(2500);
    expect(r.trendKgPerWeek!).toBeCloseTo(-0.45, 0);
    expect(r.weighIns).toBe(28);
    expect(r.missing).toEqual({ weighIns: 0, intakeDays: 0, spanDays: 0 });
  });

  it("przybieranie: TDEE 2200, spożycie 2500", () => {
    const r = adaptiveTdee(synthetic({ days: 28, tdee: 2200, intake: 2500, startKg: 60, seed: 7 }), { end: "2026-11-02" });
    expect(r.tdee!).toBeGreaterThan(2000);
    expect(r.tdee!).toBeLessThan(2400);
    expect(r.trendKgPerWeek!).toBeGreaterThan(0);
  });

  it("wiele ziaren: błąd poniżej 200 kcal w ≥ 90% przypadków", () => {
    let good = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const r = adaptiveTdee(synthetic({ days: 28, tdee: 2600, intake: 2100, startKg: 90, seed }), { end: "2026-11-02" });
      if (Math.abs(r.tdee! - 2600) < 200) good++;
    }
    expect(good).toBeGreaterThanOrEqual(27);
  });

  it("dni bez dziennika nie liczą się jako 0 kcal", () => {
    const days = synthetic({ days: 28, tdee: 2500, intake: 2000, startKg: 82, skipIntake: (i) => i % 3 === 0 });
    const r = adaptiveTdee(days, { end: "2026-11-02" });
    expect(r.intakeDays).toBeLessThan(28);
    expect(r.avgIntakeKcal!).toBeGreaterThan(1900);
    expect(r.tdee!).toBeGreaterThan(2300);
  });

  it("za mało danych (7 dni) → szacunek ze wzoru i lista braków", () => {
    const r = adaptiveTdee(synthetic({ days: 7, tdee: 2500, intake: 2000, startKg: 82 }), { end: "2026-11-02", formulaTdee: 2400 });
    expect(r.source).toBe("formula");
    expect(r.tdee).toBe(2400);
    expect(r.dataWeight).toBe(0);
    expect(r.missing.weighIns).toBe(ADAPTIVE.minWeighIns - 7);
    expect(r.missing.spanDays).toBeGreaterThan(0);
    expect(r.low!).toBeLessThan(2400);
  });

  it("bez danych i bez wzoru → brak wyniku", () => {
    expect(adaptiveTdee([], { end: "2026-11-02" })).toMatchObject({ tdee: null, source: "none", low: null });
  });

  it("2 tygodnie danych: wynik łączy wzór i dane (waga danych 0–1)", () => {
    const days = synthetic({ days: 14, tdee: 2500, intake: 2000, startKg: 82, seed: 3 });
    const r = adaptiveTdee(days, { end: "2026-11-02", formulaTdee: 2200 });
    expect(["blended", "adaptive"]).toContain(r.source);
    expect(r.dataWeight).toBeGreaterThan(0.3);
    expect(r.dataWeight).toBeLessThan(1);
    const lo = Math.min(r.adaptive!, 2200);
    const hi = Math.max(r.adaptive!, 2200);
    expect(r.tdee!).toBeGreaterThanOrEqual(lo);
    expect(r.tdee!).toBeLessThanOrEqual(hi);
  });

  it("wynik niewiarygodny (np. dziennik bardzo niepełny) → wzór", () => {
    const days: EnergyDay[] = Array.from({ length: 28 }, (_, i) => ({
      day: addDays("2026-10-06", i),
      weightKg: 80 + i * 0.3,
      intakeKcal: 500,
    }));
    expect(adaptiveTdee(days, { end: "2026-11-02", formulaTdee: 2300 }).source).toBe("formula");
  });
});

describe("prognoza celu", () => {
  it("80 → 75 kg przy −0,4 kg/tydz. = 88 dni", () => {
    expect(forecastDate({ currentKg: 80, targetKg: 75, weeklyChangeKg: -0.4, today: "2026-11-02" })).toEqual({
      days: 88,
      date: addDays("2026-11-02", 88),
    });
  });
  it("tempo w złą stronę albo zerowe → brak prognozy", () => {
    expect(forecastDate({ currentKg: 80, targetKg: 75, weeklyChangeKg: 0.2, today: "2026-11-02" }).date).toBeNull();
    expect(forecastDate({ currentKg: 80, targetKg: 75, weeklyChangeKg: 0, today: "2026-11-02" }).date).toBeNull();
  });
  it("cel osiągnięty → dziś", () => {
    expect(forecastDate({ currentKg: 75.02, targetKg: 75, weeklyChangeKg: -0.4, today: "2026-11-02" })).toEqual({ days: 0, date: "2026-11-02" });
  });
  it("powyżej 3 lat → brak prognozy", () => {
    expect(forecastDate({ currentKg: 80, targetKg: 60, weeklyChangeKg: -0.05, today: "2026-11-02" }).days).toBeNull();
  });
  it("goalForecast: plan i trend, „na dobrej drodze” gdy trend w stronę celu", () => {
    const f = goalForecast({ direction: "lose", currentKg: 80, targetKg: 75, plannedWeeklyChangeKg: -0.4, trendKgPerWeek: -0.5, today: "2026-11-02" });
    expect(f.planned.days).toBe(88);
    expect(f.trend.days).toBe(70);
    expect(f.onTrack).toBe(true);
    expect(goalForecast({ direction: "lose", currentKg: 80, targetKg: 75, plannedWeeklyChangeKg: -0.4, trendKgPerWeek: 0.1, today: "2026-11-02" }).onTrack).toBe(false);
    expect(goalForecast({ direction: "maintain", currentKg: 80, targetKg: 80, plannedWeeklyChangeKg: 0, trendKgPerWeek: 0.1, today: "2026-11-02" }).onTrack).toBe(true);
  });
});

describe("tdeeConfidence", () => {
  const end = "2026-11-02";
  it("brak danych: niska pewność, brakuje pełnego okna", () => {
    const c = tdeeConfidence(adaptiveTdee([], { end, formulaTdee: 2500 }));
    expect(c.level).toBe("low");
    expect(c.moreDays).toBe(ADAPTIVE.minSpanDays);
  });

  it("brak danych i brak wzoru: też niska", () => {
    expect(tdeeConfidence(adaptiveTdee([], { end })).level).toBe("low");
  });

  it("mało danych: niska, brakuje największego z braków", () => {
    const days = synthetic({ days: 5, tdee: 2500, intake: 2500, startKg: 80, end });
    const tdee = adaptiveTdee(days, { end, formulaTdee: 2500 });
    const c = tdeeConfidence(tdee);
    expect(c.level).toBe("low");
    expect(c.moreDays).toBe(Math.max(tdee.missing.weighIns, tdee.missing.intakeDays, tdee.missing.spanDays));
    expect(c.moreDays).toBeGreaterThan(0);
  });

  it("dziury w dzienniku: dni bez wpisu liczą się do braków", () => {
    const days = synthetic({ days: 28, tdee: 2500, intake: 2500, startKg: 80, end, skipIntake: (i) => i % 4 !== 0 });
    const tdee = adaptiveTdee(days, { end, formulaTdee: 2500 });
    const c = tdeeConfidence(tdee);
    expect(c.level).toBe("low");
    expect(c.moreDays).toBe(tdee.missing.intakeDays);
  });

  it("dość danych: średnia lub wysoka, nic nie brakuje", () => {
    const days = synthetic({ days: 28, tdee: 2500, intake: 2300, startKg: 80, end });
    const c = tdeeConfidence(adaptiveTdee(days, { end, formulaTdee: 2500 }));
    expect(["medium", "high"]).toContain(c.level);
    expect(c.moreDays).toBe(0);
  });

  it("wysoki rozrzut wag nie daje „wysokiej” pewności", () => {
    const days = synthetic({ days: 28, tdee: 2500, intake: 2300, startKg: 80, end }).map((d, i) => ({
      ...d,
      weightKg: (d.weightKg ?? 80) + (i % 2 === 0 ? 3 : -3),
    }));
    expect(tdeeConfidence(adaptiveTdee(days, { end })).level).not.toBe("high");
  });
});

describe("adaptiveTdee — messy real-world logs", () => {
  const END = "2026-11-02";
  const base = () => synthetic({ days: 28, tdee: 2500, intake: 2000, startKg: 82, seed: 7, end: END });

  it("sparse log: weigh-ins every ~4 days never give a number from data alone", () => {
    const sparse = base().map((d, i) => (i % 4 === 0 ? d : { ...d, weightKg: null }));
    const r = adaptiveTdee(sparse, { end: END, formulaTdee: 2300 });
    expect(r.source).toBe("formula");
    expect(r.adaptive).toBeNull();
    expect(r.tdee).toBe(2300);
    expect(r.missing.weighIns).toBeGreaterThan(0);
  });

  it("sparse log without a formula: 'none', never a number", () => {
    const sparse = base().map((d, i) => (i % 4 === 0 ? d : { ...d, weightKg: null }));
    const r = adaptiveTdee(sparse, { end: END });
    expect(r.source).toBe("none");
    expect(r.tdee).toBeNull();
    expect(r.low).toBeNull();
    expect(r.high).toBeNull();
  });

  it("a gap of several days in the middle does not break a log that is still long enough", () => {
    const gappy = base().map((d, i) => (i >= 10 && i < 15 ? { ...d, weightKg: null, intakeKcal: null } : d));
    const r = adaptiveTdee(gappy, { end: END, formulaTdee: 2300 });
    expect(r.weighIns).toBe(23);
    expect(r.intakeDays).toBe(23);
    expect(r.source).not.toBe("formula");
    expect(r.tdee).toBeGreaterThan(2200);
    expect(r.tdee).toBeLessThan(2800);
  });

  it("order of entries does not matter", () => {
    const days = base();
    const shuffled = [...days].reverse();
    expect(adaptiveTdee(shuffled, { end: END, formulaTdee: 2300 })).toEqual(adaptiveTdee(days, { end: END, formulaTdee: 2300 }));
  });

  it("entries after the window end or before its start are ignored", () => {
    const days = base();
    const noise: EnergyDay[] = [
      { day: addDays(END, 3), weightKg: 120, intakeKcal: 9000 },
      { day: addDays(END, -60), weightKg: 40, intakeKcal: 500 },
    ];
    expect(adaptiveTdee([...days, ...noise], { end: END, formulaTdee: 2300 })).toEqual(adaptiveTdee(days, { end: END, formulaTdee: 2300 }));
  });

  it("two weigh-ins on one day count as one weigh-in day, not two", () => {
    // 4 distinct days (spanning 14 days) with two weigh-ins each = 8 rows, but only 4 weigh-in days.
    const rows: EnergyDay[] = [];
    for (const i of [0, 4, 9, 14]) {
      const day = addDays(END, -27 + i);
      rows.push({ day, weightKg: 80, intakeKcal: 2000 });
      rows.push({ day, weightKg: 80.2, intakeKcal: 2000 });
    }
    const r = adaptiveTdee(rows, { end: END, formulaTdee: 2300 });
    expect(r.weighIns).toBe(4);
    expect(r.source).toBe("formula");
  });

  it("two weigh-ins on one day are averaged for the fit", () => {
    const days = base();
    const doubled: EnergyDay[] = days.flatMap((d) => [
      { ...d, weightKg: (d.weightKg as number) - 0.3 },
      { day: d.day, weightKg: (d.weightKg as number) + 0.3, intakeKcal: null },
    ]);
    const a = adaptiveTdee(doubled, { end: END, formulaTdee: 2300 });
    const b = adaptiveTdee(days, { end: END, formulaTdee: 2300 });
    expect(a.weighIns).toBe(b.weighIns);
    expect(a.trendKgPerWeek).toBeCloseTo(b.trendKgPerWeek as number, 6);
  });

  it("one water-weight spike (+3 kg) moves the estimate by far less than 300 kcal", () => {
    const days = base();
    const clean = adaptiveTdee(days, { end: END, formulaTdee: 2300 });
    const spiked = days.map((d, i) => (i === 20 ? { ...d, weightKg: (d.weightKg as number) + 3 } : d));
    const r = adaptiveTdee(spiked, { end: END, formulaTdee: 2300 });
    expect(Math.abs((r.tdee as number) - (clean.tdee as number))).toBeLessThan(300);
  });

  it("a spike widens the interval compared with the clean log", () => {
    const days = base();
    const clean = adaptiveTdee(days, { end: END });
    const spiked = adaptiveTdee(days.map((d, i) => (i === 20 ? { ...d, weightKg: (d.weightKg as number) + 3 } : d)), { end: END });
    expect((spiked.high as number) - (spiked.low as number)).toBeGreaterThan((clean.high as number) - (clean.low as number));
  });

  it("days with a single logged meal (tiny intake) do not turn into a number outside the plausible range", () => {
    const days = base().map((d) => ({ ...d, intakeKcal: 150 }));
    const r = adaptiveTdee(days, { end: END, formulaTdee: 2300 });
    expect(r.source).toBe("formula");
    expect(r.tdee).toBe(2300);
  });

  it("zero-kcal days are treated as not logged, not as fasting", () => {
    const days = base().map((d, i) => (i % 2 === 0 ? { ...d, intakeKcal: 0 } : d));
    const r = adaptiveTdee(days, { end: END, formulaTdee: 2300 });
    expect(r.intakeDays).toBe(14);
    expect(r.avgIntakeKcal as number).toBeGreaterThan(1500);
  });

  it("a long flat period: weight steady, intake equals TDEE → estimate close to intake", () => {
    const days = synthetic({ days: 28, tdee: 2400, intake: 2400, startKg: 75, seed: 3, end: END });
    const r = adaptiveTdee(days, { end: END, formulaTdee: 2400 });
    expect(Math.abs((r.trendKgPerWeek as number))).toBeLessThan(0.3);
    expect(Math.abs((r.tdee as number) - 2400)).toBeLessThan(250);
  });

  it("non-finite weights and intakes are ignored, never propagated as NaN", () => {
    const days = base().map((d, i) => (i === 5 ? { ...d, weightKg: Number.NaN, intakeKcal: Number.POSITIVE_INFINITY } : d));
    const r = adaptiveTdee(days, { end: END, formulaTdee: 2300 });
    expect(Number.isFinite(r.tdee as number)).toBe(true);
    expect(Number.isFinite(r.low as number)).toBe(true);
    expect(r.weighIns).toBe(27);
  });
});

describe("weightTrendSeries — messy input", () => {
  it("duplicate days are averaged and out-of-order input gives the same series", () => {
    const rows: EnergyDay[] = [
      { day: "2026-11-03", weightKg: 80.4 },
      { day: "2026-11-01", weightKg: 80 },
      { day: "2026-11-01", weightKg: 81 },
      { day: "2026-11-02", weightKg: null },
    ];
    const s = weightTrendSeries(rows);
    expect(s.map((p) => p.day)).toEqual(["2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(s[0]!.weightKg).toBeCloseTo(80.5, 9);
    expect(weightTrendSeries([...rows].reverse())).toEqual(s);
  });

  it("days without any weight give a null trend until the first weigh-in", () => {
    const s = weightTrendSeries([
      { day: "2026-11-01", intakeKcal: 2000 },
      { day: "2026-11-03", weightKg: 70 },
    ]);
    expect(s.map((p) => p.trendKg)).toEqual([null, null, 70]);
  });

  it("an outlier moves the smoothed trend by at most alpha × jump", () => {
    const rows: EnergyDay[] = Array.from({ length: 10 }, (_, i) => ({ day: addDays("2026-11-01", i), weightKg: i === 5 ? 83 : 80 }));
    const s = weightTrendSeries(rows);
    expect(s[4]!.trendKg).toBeCloseTo(80, 9);
    expect(s[5]!.trendKg).toBeCloseTo(80 + ADAPTIVE.emaAlpha * 3, 9);
  });
});
