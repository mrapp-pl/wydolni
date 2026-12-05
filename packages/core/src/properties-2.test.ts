// Testy właściwościowe, część 2: tempa treningowe i indeks formy, korekta na upał, strefy z LTHR/badania,
// prognozy i korekta trasy, taper, progresja kilometrażu, obciążenie treningowe i adaptacja planu.
// Moduły z properties.test.ts i terrain-properties.test.ts (czas, jednostki, Riegel, międzyczasy, Karvonen,
// bieżnia/nachylenie) są tu pominięte. Bez zależności: deterministyczny generator mulberry32.
import { describe, expect, it } from "vitest";
import {
  adaptAfterBreak,
  adaptAfterMissed,
  adaptForFeeling,
  BREAK_RULES,
  isLongDay,
  isQualityDay,
  minimumSession,
  skippedDaysBefore,
  type AdaptDay,
} from "./plan-adapt";
import { addDays, startOfWeek } from "./calendar";
import { CATALOG } from "./catalog";
import { dewPointC, HEAT_RANGE, heatPaceAdjust } from "./heat-pace";
import {
  fitnessIndex,
  PACE_ZONES,
  paceAtFitnessFraction,
  speedAtVo2,
  sustainableVo2Fraction,
  timeForFitnessIndex,
  trainingPaces,
  vo2AtSpeed,
  zonePace,
} from "./paces";
import { COURSE_COST_DEFAULTS, courseCorrection, predictRace, riegel } from "./predict";
import { progressionRange } from "./rules";
import { taperPlan, TAPER_SHARES } from "./taper";
import { loadSeries, sessionLoad, type LoadActivity } from "./training-load";
import { hrZonesFromHrmax, hrZonesFromLab, hrZonesFromLthr, resolveHrZones } from "./zones";

const CASES = 200;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function forAll(seed: number, body: (rnd: () => number) => void, cases = CASES): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < cases; i++) {
    try {
      body(rnd);
    } catch (e) {
      throw new Error(`seed=${seed} case=${i}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

const float = (rnd: () => number, lo: number, hi: number) => lo + rnd() * (hi - lo);
const int = (rnd: () => number, lo: number, hi: number) => Math.floor(float(rnd, lo, hi + 1));
const pick = <T>(rnd: () => number, xs: readonly T[]): T => xs[int(rnd, 0, xs.length - 1)]!;

describe("tempa treningowe z T10K", () => {
  it("każda strefa: fast ≤ slow, wartości skończone i dodatnie", () => {
    forAll(1, (rnd) => {
      const t10k = float(rnd, 150, 600);
      const all = trainingPaces(t10k);
      for (const z of PACE_ZONES) {
        expect(all[z].fast).toBeGreaterThan(0);
        expect(all[z].fast).toBeLessThanOrEqual(all[z].slow);
        expect(Number.isFinite(all[z].slow)).toBe(true);
      }
    });
  });
  it("wolniejsze T10K ⇒ każda strefa wolniejsza (skalowanie liniowe)", () => {
    forAll(2, (rnd) => {
      const a = float(rnd, 150, 500);
      const b = a * float(rnd, 1.01, 1.6);
      for (const z of PACE_ZONES) {
        expect(zonePace(b, z).fast).toBeGreaterThan(zonePace(a, z).fast);
        expect(zonePace(b, z).slow).toBeGreaterThan(zonePace(a, z).slow);
        expect(zonePace(b, z).fast / zonePace(a, z).fast).toBeCloseTo(b / a, 9);
      }
    });
  });
  it("kolejność intensywności: E > Z2 > Q > T10K > T5K > R (wolniejszy koniec zakresu)", () => {
    forAll(3, (rnd) => {
      const p = trainingPaces(float(rnd, 150, 600));
      const order = ["E", "Z2", "Q", "T10K", "T5K", "R"] as const;
      for (let i = 1; i < order.length; i++) expect(p[order[i - 1]!].slow).toBeGreaterThan(p[order[i]!].slow);
    });
  });
});

describe("Daniels–Gilbert: indeks formy", () => {
  it("vo2AtSpeed i speedAtVo2 są wzajemnie odwrotne", () => {
    forAll(4, (rnd) => {
      const v = float(rnd, 80, 450);
      expect(speedAtVo2(vo2AtSpeed(v))).toBeCloseTo(v, 6);
    });
  });
  it("timeForFitnessIndex(fitnessIndex(d, t), d) wraca do t", () => {
    forAll(5, (rnd) => {
      const d = float(rnd, 1, 42.2);
      const t = d * float(rnd, 180, 480);
      const idx = fitnessIndex(d, t)!;
      expect(timeForFitnessIndex(idx, d)!).toBeCloseTo(t, 3);
    });
  });
  it("szybszy wynik na tym samym dystansie ⇒ wyższy indeks; wyższy indeks ⇒ krótszy czas", () => {
    forAll(6, (rnd) => {
      const d = float(rnd, 1.5, 42);
      const t = d * float(rnd, 200, 450);
      const faster = t * float(rnd, 0.8, 0.99);
      expect(fitnessIndex(d, faster)!).toBeGreaterThan(fitnessIndex(d, t)!);
      const i1 = float(rnd, 30, 70);
      const i2 = i1 + float(rnd, 0.5, 10);
      expect(timeForFitnessIndex(i2, d)!).toBeLessThan(timeForFitnessIndex(i1, d)!);
    });
  });
  it("wyższy VDOT ⇒ szybsze tempo przy tym samym ułamku; większy ułamek ⇒ szybsze tempo", () => {
    forAll(7, (rnd) => {
      const i1 = float(rnd, 30, 70);
      const i2 = i1 + float(rnd, 0.5, 10);
      const f = float(rnd, 0.6, 1);
      expect(paceAtFitnessFraction(i2, f)).toBeLessThan(paceAtFitnessFraction(i1, f));
      const f2 = Math.min(1.05, f + float(rnd, 0.01, 0.1));
      expect(paceAtFitnessFraction(i1, f2)).toBeLessThan(paceAtFitnessFraction(i1, f));
    });
  });
  it("ułamek VO₂max możliwy do utrzymania maleje z czasem trwania", () => {
    forAll(8, (rnd) => {
      const m = float(rnd, 3, 300);
      expect(sustainableVo2Fraction(m + float(rnd, 0.1, 30))).toBeLessThan(sustainableVo2Fraction(m));
    });
  });
});

describe("korekta tempa na upał", () => {
  const ranges = (rnd: () => number) => ({
    pace: float(rnd, 150, 600),
    t: float(rnd, HEAT_RANGE.tempC.min, HEAT_RANGE.tempC.max),
    h: float(rnd, HEAT_RANGE.humidityPct.min, HEAT_RANGE.humidityPct.max),
  });
  it("nigdy nie przyspiesza; spowolnienie 0–12%, wynik skończony", () => {
    forAll(9, (rnd) => {
      const { pace, t, h } = ranges(rnd);
      const r = heatPaceAdjust(pace, t, h)!;
      expect(r.adjustedPaceSPerKm).toBeGreaterThanOrEqual(pace);
      expect(r.slowdownPct).toBeGreaterThanOrEqual(0);
      expect(r.slowdownPct).toBeLessThanOrEqual(12);
      expect(Number.isFinite(r.adjustedPaceSPerKm)).toBe(true);
    });
  });
  it("cieplej ⇒ tempo nie szybsze (stała wilgotność)", () => {
    forAll(10, (rnd) => {
      const { pace, t, h } = ranges(rnd);
      const t2 = Math.min(HEAT_RANGE.tempC.max, t + float(rnd, 0, 8));
      expect(heatPaceAdjust(pace, t2, h)!.adjustedPaceSPerKm).toBeGreaterThanOrEqual(heatPaceAdjust(pace, t, h)!.adjustedPaceSPerKm);
    });
  });
  it("wilgotniej ⇒ tempo nie szybsze (stała temperatura)", () => {
    forAll(11, (rnd) => {
      const { pace, t, h } = ranges(rnd);
      const h2 = Math.min(100, h + float(rnd, 0, 40));
      expect(heatPaceAdjust(pace, t, h2)!.adjustedPaceSPerKm).toBeGreaterThanOrEqual(heatPaceAdjust(pace, t, h)!.adjustedPaceSPerKm);
    });
  });
  it("spowolnienie nie zależy od tempa bazowego (skalowanie liniowe)", () => {
    forAll(12, (rnd) => {
      const { pace, t, h } = ranges(rnd);
      const k = float(rnd, 0.5, 2);
      const a = heatPaceAdjust(pace, t, h)!;
      const b = heatPaceAdjust(pace * k, t, h)!;
      expect(b.slowdownPct).toBe(a.slowdownPct);
      expect(b.adjustedPaceSPerKm / (pace * k)).toBeCloseTo(a.adjustedPaceSPerKm / pace, 9);
    });
  });
  it("punkt rosy ≤ temperatura i rośnie z wilgotnością; 100% wilgotności = temperatura", () => {
    forAll(13, (rnd) => {
      const { t, h } = ranges(rnd);
      expect(dewPointC(t, h)!).toBeLessThanOrEqual(t + 1e-9);
      expect(dewPointC(t, Math.min(100, h + 5))!).toBeGreaterThanOrEqual(dewPointC(t, h)!);
      expect(dewPointC(t, 100)!).toBeCloseTo(t, 6);
    });
  });
});

describe("strefy tętna z LTHR, badania i HRmax", () => {
  it("LTHR: strefy bez luk i nakładek (górna = dolna następnej − 1), rosną z LTHR", () => {
    forAll(14, (rnd) => {
      const lthr = int(rnd, 120, 200);
      const z = hrZonesFromLthr(lthr);
      const by = Object.fromEntries(z.map((x) => [x.code, x]));
      expect(by.E!.max).toBe(by.Z2!.min! - 1);
      expect(by.Z2!.max).toBe(by.Q!.min! - 1);
      expect(by.Q!.max).toBe(by.I!.min! - 1);
      expect(by.I!.max).toBeNull();
      const z2 = hrZonesFromLthr(lthr + int(rnd, 1, 20));
      z.forEach((zone, i) => {
        if (zone.min !== null) expect(z2[i]!.min!).toBeGreaterThanOrEqual(zone.min);
      });
    });
  });
  it("badanie: strefy E/L ≤ LT1 < Z2 < Q < I, bez luk", () => {
    forAll(15, (rnd) => {
      const lt2 = int(rnd, 140, 195);
      const lt1 = Math.round(lt2 * float(rnd, 0.7, 0.88));
      const by = Object.fromEntries(hrZonesFromLab({ lt1, lt2 }).map((x) => [x.code, x]));
      expect(by.E!.max).toBe(lt1);
      expect(by.Z2!.min).toBe(lt1 + 1);
      expect(by.Z2!.max).toBe(by.Q!.min! - 1);
      expect(by.Q!.max).toBe(by.I!.min! - 1);
      expect(by.Z2!.min!).toBeLessThanOrEqual(by.Z2!.max!);
    });
  });
  it("HRmax: granice całkowite, dolna ≤ górna, górna ≤ HRmax, wyższy HRmax ⇒ nie niższe", () => {
    forAll(16, (rnd) => {
      const hr = int(rnd, 150, 210);
      const a = hrZonesFromHrmax(hr);
      const b = hrZonesFromHrmax(hr + int(rnd, 1, 10));
      a.forEach((z, i) => {
        for (const v of [z.min, z.max]) if (v !== null) expect(Number.isInteger(v)).toBe(true);
        if (z.max !== null) expect(z.max).toBeLessThanOrEqual(hr);
        if (z.min !== null && z.max !== null) expect(z.min).toBeLessThanOrEqual(z.max);
        if (z.max !== null) expect(b[i]!.max!).toBeGreaterThanOrEqual(z.max);
      });
    });
  });
  it("resolveHrZones: kolejność E, L, Z2… bez duplikatów kodów; null bez danych", () => {
    forAll(17, (rnd) => {
      const r = resolveHrZones({ hrmax: int(rnd, 150, 210), lthr: rnd() < 0.5 ? int(rnd, 130, 190) : undefined })!;
      const codes = r.zones.map((z) => z.code);
      expect(new Set(codes).size).toBe(codes.length);
    });
    expect(resolveHrZones({})).toBeNull();
  });
});

describe("prognozy i korekta trasy", () => {
  it("predictRace: zakres fast ≤ slow obejmuje obie metody; dłuższy dystans ⇒ dłuższy zakres", () => {
    forAll(18, (rnd) => {
      const from = float(rnd, 3, 25);
      const t = from * float(rnd, 200, 420);
      const to = from * float(rnd, 1.1, 3);
      const p = predictRace(t, from, to)!;
      expect(p.range.fast).toBeLessThanOrEqual(p.range.slow);
      expect(p.range.fast).toBeLessThanOrEqual(Math.min(p.riegel, p.formula));
      expect(p.range.slow).toBeGreaterThanOrEqual(Math.max(p.riegel, p.formula));
      const farther = predictRace(t, from, to * 1.2)!;
      expect(farther.riegel).toBeGreaterThan(p.riegel);
      expect(farther.formula).toBeGreaterThan(p.formula);
    });
  });
  it("Riegel: wykładnik większy ⇒ dłuższa prognoza na dłuższy, krótsza na krótszy dystans", () => {
    forAll(19, (rnd) => {
      const t = float(rnd, 900, 15000);
      const from = float(rnd, 5, 21);
      expect(riegel(t, from, from * 2, 1.1)!).toBeGreaterThan(riegel(t, from, from * 2, 1.0)!);
      expect(riegel(t, from, from / 2, 1.1)!).toBeLessThan(riegel(t, from, from / 2, 1.0)!);
    });
  });
  it("courseCorrection: więcej podbiegów ⇒ nie krótszy czas; więcej zbiegu ⇒ nie dłuższy; liniowo w tempie", () => {
    forAll(20, (rnd) => {
      const gain = float(rnd, 0, 1500);
      const loss = float(rnd, 0, 1500);
      const pace = float(rnd, 200, 450);
      const base = courseCorrection({ elevationGainM: gain, elevationLossM: loss, paceSecPerKm: pace });
      expect(courseCorrection({ elevationGainM: gain + 100, elevationLossM: loss, paceSecPerKm: pace })).toBeGreaterThan(base);
      expect(courseCorrection({ elevationGainM: gain, elevationLossM: loss + 100, paceSecPerKm: pace })).toBeLessThan(base);
      expect(courseCorrection({ elevationGainM: gain, elevationLossM: loss, paceSecPerKm: pace * 2 })).toBeCloseTo(base * 2, 6);
      expect(Number.isFinite(base)).toBe(true);
    });
    expect(courseCorrection({ elevationGainM: 0, elevationLossM: 0, paceSecPerKm: 300 })).toBe(0);
    expect(COURSE_COST_DEFAULTS.upFlatEquivalentM).toBeGreaterThan(COURSE_COST_DEFAULTS.downFlatEquivalentM);
  });
});

describe("taper", () => {
  it("liczba tygodni = min(3, ⌊start⌋), udziały malejące, ostatni tydzień = start, km ≤ szczyt", () => {
    forAll(21, (rnd) => {
      const peak = float(rnd, 10, 150);
      const weeksToRace = int(rnd, -2, 8);
      const plan = taperPlan(peak, weeksToRace, pick(rnd, ["A", "B", "C"] as const));
      expect(plan.weeks.length).toBe(Math.min(3, Math.max(0, weeksToRace)));
      plan.weeks.forEach((w, i) => {
        expect(w.weeksBeforeRace).toBe(plan.weeks.length - 1 - i);
        expect(w.km).toBeLessThanOrEqual(peak);
        if (i > 0) expect(w.share).toBeLessThan(plan.weeks[i - 1]!.share);
      });
      if (plan.weeks.length > 0) expect(plan.weeks.at(-1)!.share).toBe(TAPER_SHARES.at(-1));
    });
  });
  it("większy szczyt ⇒ km niemalejące; powtórne wywołanie daje identyczny wynik (czystość)", () => {
    forAll(22, (rnd) => {
      const peak = float(rnd, 10, 150);
      const level = pick(rnd, ["A", "B", "C"] as const);
      const a = taperPlan(peak, 3, level);
      const b = taperPlan(peak * float(rnd, 1, 2), 3, level);
      a.weeks.forEach((w, i) => expect(b.weeks[i]!.km).toBeGreaterThanOrEqual(w.km));
      expect(taperPlan(peak, 3, level)).toEqual(a);
    });
  });
  it("start dalej niż 3 tygodnie nie wydłuża taperu (nasycenie)", () => {
    forAll(23, (rnd) => {
      const peak = float(rnd, 10, 150);
      expect(taperPlan(peak, int(rnd, 3, 30), "B")).toEqual(taperPlan(peak, 3, "B"));
    });
  });
  it("wejście nieskończone, NaN lub ≤ 0 → pusty plan, bez wyjątku", () => {
    for (const peak of [0, -5, Number.NaN, Infinity]) expect(taperPlan(peak, 3, "A").weeks).toEqual([]);
    expect(taperPlan(50, Number.NaN, "A").weeks).toEqual([]);
  });
});

describe("progresja kilometrażu", () => {
  it("zakres: 0 ≤ min ≤ max, skończone, nigdy więcej niż +10% (lub +1 km) ponad ostatni tydzień z biegiem", () => {
    forAll(24, (rnd) => {
      const n = int(rnd, 1, 8);
      const weeks = Array.from({ length: n }, () => (rnd() < 0.15 ? 0 : float(rnd, 1, 120)));
      const r = progressionRange(weeks);
      if (weeks.every((w) => w === 0)) {
        expect(r).toBeNull();
        return;
      }
      const ref = weeks[weeks.map((w) => w > 0).lastIndexOf(true)]!;
      expect(r).not.toBeNull();
      expect(r!.minKm).toBeGreaterThanOrEqual(0);
      expect(r!.minKm).toBeLessThanOrEqual(r!.maxKm);
      expect(Number.isFinite(r!.maxKm)).toBe(true);
      expect(r!.maxKm).toBeLessThanOrEqual(Math.max(ref * 1.1, ref + 1) + 0.05);
    });
  });
  it("czysta funkcja: wejście nie jest mutowane, wynik powtarzalny", () => {
    forAll(25, (rnd) => {
      const weeks = Array.from({ length: int(rnd, 1, 6) }, () => float(rnd, 5, 80));
      const copy = [...weeks];
      expect(progressionRange(weeks)).toEqual(progressionRange(weeks));
      expect(weeks).toEqual(copy);
    });
  });
  it("dłuższa przerwa ⇒ niższy limit powrotu (niemalejąca ostrożność)", () => {
    forAll(26, (rnd) => {
      const base = float(rnd, 10, 100);
      const max = (zeros: number) => progressionRange([base, ...Array<number>(zeros).fill(0)])!.maxKm;
      for (let z = 1; z < 6; z++) expect(max(z + 1)).toBeLessThanOrEqual(max(z));
    });
  });
  it("ujemne lub nieskończone wartości → null", () => {
    expect(progressionRange([10, -1])).toBeNull();
    expect(progressionRange([10, Infinity])).toBeNull();
  });
});

describe("obciążenie treningowe", () => {
  const FROM = "2026-03-01";
  const TO = "2026-04-10";
  const gen = (rnd: () => number): LoadActivity[] =>
    Array.from({ length: int(rnd, 0, 40) }, () => ({
      date: addDays("2026-01-01", int(rnd, 0, 99)),
      durationS: int(rnd, 600, 7200),
      rpe: rnd() < 0.3 ? null : int(rnd, 1, 10),
      sport: "run",
    }));

  it("sessionLoad: rośnie z czasem i z RPE, nieujemny; czas ujemny = 0", () => {
    forAll(27, (rnd) => {
      const d = int(rnd, 60, 8000);
      const rpe = int(rnd, 1, 9);
      const a = sessionLoad({ date: FROM, durationS: d, rpe, sport: "run" });
      expect(sessionLoad({ date: FROM, durationS: d + 60, rpe, sport: "run" }).load).toBeGreaterThan(a.load);
      expect(sessionLoad({ date: FROM, durationS: d, rpe: rpe + 1, sport: "run" }).load).toBeGreaterThan(a.load);
      expect(a.load).toBeGreaterThanOrEqual(0);
      expect(a.estimated).toBe(false);
    });
    expect(sessionLoad({ date: FROM, durationS: -100, rpe: 5, sport: "run" }).load).toBe(0);
  });
  it("seria: liczba punktów = dni okresu, kondycja i zmęczenie ≥ 0, świeżość = kondycja − zmęczenie (±0,1)", () => {
    forAll(28, (rnd) => {
      const s = loadSeries(gen(rnd), FROM, TO);
      expect(s.points.length).toBe(41);
      for (const p of s.points) {
        expect(p.fitness).toBeGreaterThanOrEqual(0);
        expect(p.fatigue).toBeGreaterThanOrEqual(0);
        expect(Math.abs(p.form - (p.fitness - p.fatigue))).toBeLessThanOrEqual(0.101);
        expect(Number.isFinite(p.form)).toBe(true);
      }
    });
  }, 30_000);
  it("dłuższy trening ⇒ kondycja i zmęczenie w żadnym dniu nie spadają", () => {
    forAll(29, (rnd) => {
      const acts = gen(rnd);
      if (acts.length === 0) return;
      const more = acts.map((a, i) => (i === 0 ? { ...a, durationS: a.durationS + 1800 } : a));
      const a = loadSeries(acts, FROM, TO).points;
      const b = loadSeries(more, FROM, TO).points;
      a.forEach((p, i) => {
        expect(b[i]!.fitness).toBeGreaterThanOrEqual(p.fitness);
        expect(b[i]!.fatigue).toBeGreaterThanOrEqual(p.fatigue);
      });
    });
  });
  it("kolejność aktywności nie ma znaczenia; podział treningu z tego samego dnia na dwa daje tę samą serię", () => {
    forAll(30, (rnd) => {
      const acts = gen(rnd);
      const s = loadSeries(acts, FROM, TO);
      expect(loadSeries([...acts].reverse(), FROM, TO)).toEqual(s);
      const first = acts.find((a) => a.rpe !== null);
      if (!first) return;
      const half = { ...first, durationS: first.durationS / 2 };
      const rest = acts.filter((a) => a !== first);
      const split = loadSeries([...rest, half, { ...half }], FROM, TO);
      split.points.forEach((p, i) => {
        expect(Math.abs(p.fitness - s.points[i]!.fitness)).toBeLessThanOrEqual(0.101);
        expect(Math.abs(p.fatigue - s.points[i]!.fatigue)).toBeLessThanOrEqual(0.101);
      });
    });
  });
  it("brak treningów ⇒ same zera; stałe dzienne obciążenie ⇒ zmęczenie dogania kondycję od dołu", () => {
    const empty = loadSeries([], FROM, TO);
    expect(empty.points.every((p) => p.load === 0 && p.fitness === 0 && p.fatigue === 0 && p.form === 0)).toBe(true);
    const daily: LoadActivity[] = Array.from({ length: 140 }, (_, i) => ({
      date: addDays("2025-12-01", i),
      durationS: 3600,
      rpe: 5,
      sport: "run",
    }));
    const pts = loadSeries(daily, "2026-04-01", "2026-04-10").points;
    for (const p of pts) {
      expect(p.fitness).toBeLessThanOrEqual(300);
      expect(p.fatigue).toBeLessThanOrEqual(300);
      expect(p.fatigue).toBeGreaterThanOrEqual(p.fitness - 0.1);
    }
  });
});

describe("adaptacja planu", () => {
  const QUALITY = CATALOG.find((u) => u.quality)!.code;
  const LONG = CATALOG.find((u) => u.long)!.code;
  const EASY = "E1";
  const TODAY = "2026-03-11"; // środa

  function genPlan(rnd: () => number): AdaptDay[] {
    return Array.from({ length: 21 }, (_, i) => {
      const date = addDays(addDays(startOfWeek(TODAY), -7), i);
      const unit = rnd() < 0.15 ? null : pick(rnd, [QUALITY, LONG, EASY, "E4"]);
      return {
        id: `d${i}`,
        date,
        unit,
        distanceKm: unit === null ? 0 : float(rnd, 4, 30),
        durationS: 0,
        kind: rnd() < 0.05 ? ("race" as const) : ("run" as const),
        status: pick(rnd, ["planned", "planned", "planned", "done", "skipped", "changed"] as const),
      };
    });
  }

  it("zmiany dotyczą tylko dni zaplanowanych w oknie; id unikalne; start tylko „keep”", () => {
    forAll(31, (rnd) => {
      const plan = genPlan(rnd);
      const reason = pick(rnd, ["tired", "ill", "pain"] as const);
      const days = int(rnd, 1, 14);
      const changes = adaptForFeeling(plan, { reason, today: TODAY, days });
      const maxEnd = addDays(TODAY, (reason === "ill" ? 14 : 13) + (reason === "ill" ? 3 : 0));
      expect(new Set(changes.map((c) => c.id)).size).toBe(changes.length);
      for (const c of changes) {
        const d = plan.find((x) => x.id === c.id)!;
        expect(d.status).toBe("planned");
        expect(d.date >= TODAY && d.date <= maxEnd).toBe(true);
        if (d.kind === "race") expect(c.action).toBe("keep");
        if (reason !== "tired" && d.kind !== "race" && d.date < addDays(TODAY, days)) expect(c.action).toBe("skip");
      }
    });
  });
  it("zmęczenie: spokojne biegi bez zmian; dłuższe okno nie usuwa wcześniejszych zmian", () => {
    forAll(32, (rnd) => {
      const plan = genPlan(rnd);
      const short = adaptForFeeling(plan, { reason: "tired", today: TODAY, days: 3 });
      const long = adaptForFeeling(plan, { reason: "tired", today: TODAY, days: 10 });
      for (const c of short) expect(long).toContainEqual(c);
      for (const c of long) {
        const d = plan.find((x) => x.id === c.id)!;
        if (d.kind === "run") expect(isQualityDay(d) || isLongDay(d)).toBe(true);
      }
    });
  });
  it("przerwa: stopień niemalejący z liczbą dni, skracanie zawsze zmniejsza, bez zmian < 3 dni", () => {
    const tiers = ["none", "short", "week", "fortnight", "long"];
    forAll(33, (rnd) => {
      const plan = genPlan(rnd);
      const skipped = int(rnd, 0, 40);
      const a = adaptAfterBreak(plan, { today: TODAY, skippedDays: skipped });
      const b = adaptAfterBreak(plan, { today: TODAY, skippedDays: skipped + int(rnd, 0, 20) });
      expect(tiers.indexOf(b.tier)).toBeGreaterThanOrEqual(tiers.indexOf(a.tier));
      expect(a.summary === "").toBe(a.tier === "none");
      if (skipped < BREAK_RULES[0].fromDays) expect(a.changes).toEqual([]);
      for (const c of a.changes) {
        const d = plan.find((x) => x.id === c.id)!;
        if (c.action === "shorten") expect(c.distanceKm).toBeLessThan(d.distanceKm);
        expect(c.date).toBe(d.date);
      }
    });
  });
  it("przerwa: czynniki skracania malejące z długością przerwy, okna rosnące", () => {
    for (let i = 1; i < BREAK_RULES.length; i++) {
      expect(BREAK_RULES[i]!.factor).toBeLessThan(BREAK_RULES[i - 1]!.factor);
      expect(BREAK_RULES[i]!.windowDays).toBeGreaterThan(BREAK_RULES[i - 1]!.windowDays);
      expect(BREAK_RULES[i]!.noQualityDays).toBeGreaterThanOrEqual(BREAK_RULES[i - 1]!.noQualityDays);
    }
  });
  it("opuszczone treningi: jeden wpis na dzień, przeniesienie na wolny dzień ≥ dziś w tym samym tygodniu", () => {
    forAll(34, (rnd) => {
      const plan = genPlan(rnd);
      const doneDates = plan.filter(() => rnd() < 0.2).map((d) => d.date);
      const changes = adaptAfterMissed(plan, { today: TODAY, doneDates });
      const sunday = addDays(startOfWeek(TODAY), 6);
      expect(new Set(changes.map((c) => c.id)).size).toBe(changes.length);
      const targets: string[] = [];
      for (const c of changes) {
        const d = plan.find((x) => x.id === c.id)!;
        expect(d.date < TODAY).toBe(true);
        expect(d.kind).toBe("run");
        if (c.action === "move") {
          expect(c.toDate >= TODAY && c.toDate <= sunday).toBe(true);
          expect(plan.some((x) => x.date === c.toDate && x.status !== "skipped")).toBe(false);
          targets.push(c.toDate);
        }
      }
      expect(new Set(targets).size).toBe(targets.length);
    });
  });
  it("minimum: tylko dla zaplanowanego biegu, zawsze 10 min, zamiana akcentu i długiego na E4; nie zmienia wejścia", () => {
    forAll(35, (rnd) => {
      const day = genPlan(rnd)[0]!;
      const copy = { ...day };
      const m = minimumSession(day);
      expect(day).toEqual(copy);
      if (day.status !== "planned" || day.kind === "race") {
        expect(m).toBeNull();
        return;
      }
      if (m) {
        expect(m.action).toBe("minimum");
        if (m.action === "minimum") {
          expect(m.durationS).toBe(600);
          expect(m.unit === "E4").toBe(isQualityDay(day) || isLongDay(day));
        }
      }
    });
  });
  it("skippedDaysBefore: ≥ 0, dni po dziś nie wpływają, dodanie nowszej aktywności nie zwiększa przerwy", () => {
    forAll(36, (rnd) => {
      const dates = Array.from({ length: int(rnd, 0, 10) }, () => addDays(TODAY, -int(rnd, 0, 60)));
      const r = skippedDaysBefore(dates, TODAY);
      if (r !== null) expect(r).toBeGreaterThanOrEqual(0);
      expect(skippedDaysBefore([...dates, addDays(TODAY, int(rnd, 0, 10))], TODAY)).toBe(r);
      const newer = skippedDaysBefore([...dates, addDays(TODAY, -int(rnd, 1, 3))], TODAY)!;
      if (r !== null) expect(newer).toBeLessThanOrEqual(r);
    });
    expect(skippedDaysBefore([], TODAY)).toBeNull();
  });
});
