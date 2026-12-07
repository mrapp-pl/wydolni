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
