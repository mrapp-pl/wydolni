// Testy właściwościowe, część 4: tabele tempa i odcinków, tabela upału, cele węglowodanowe, zaokrąglanie.
// Deterministyczny generator mulberry32 (bez fast-check), jak w properties*.test.ts; inne właściwości niż tam.
import { describe, expect, it } from "vitest";
import { dewPointC, HEAT_SLOWDOWN, heatPaceAdjust } from "./heat-pace";
import { carbsTarget, defaultAidStations, FUELING_DEFAULTS } from "./fueling";
import {
  INTERVAL_DISTANCES_M,
  intervalTimes,
  PACE_TABLE_DISTANCES,
  PACE_TABLE_STEP_SEC,
  paceTableRows,
  TRACK_PACE_TABLE_DISTANCES_M,
  trackSplitsTable,
} from "./pace-table";
import { hrZonesFromHrmax } from "./zones";
import { round1, round2 } from "./round";
import { formatDuration, formatPace } from "./time";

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

describe("tabele tempa (pace-table)", () => {
  it("wiersze: tempo rośnie o stały krok, czas rośnie, prędkość maleje, etykiety bez „:60”", () => {
    for (const def of PACE_TABLE_DISTANCES) {
      const rows = paceTableRows(def);
      expect(rows.length).toBeGreaterThan(1);
      expect(rows[0]!.paceSecPerKm).toBe(def.fromPaceSec);
      rows.forEach((r, i) => {
        expect(r.pace).toBe(formatPace(r.paceSecPerKm));
        expect(r.time).toBe(formatDuration(r.timeSeconds));
        expect(r.pace).not.toMatch(/:6\d/);
        expect(r.time).not.toMatch(/:6\d/);
        expect(r.timeSeconds).toBeCloseTo(r.paceSecPerKm * def.distanceKm, 6);
        if (i === 0) return;
        const p = rows[i - 1]!;
        expect(r.paceSecPerKm - p.paceSecPerKm).toBe(PACE_TABLE_STEP_SEC);
        expect(r.timeSeconds).toBeGreaterThan(p.timeSeconds);
        expect(r.speedKmh).toBeLessThanOrEqual(p.speedKmh);
      });
    }
  });

  it("intervalTimes: czas rośnie z odcinkiem i z tempem, liniowo (2× tempo = 2× czas)", () => {
    forAll(41, (rnd) => {
      const pace = float(rnd, 120, 900);
      const a = intervalTimes(pace);
      const b = intervalTimes(pace * 2);
      expect(a.map((x) => x.distanceM)).toEqual([...INTERVAL_DISTANCES_M]);
      a.forEach((x, i) => {
        if (i > 0) expect(x.seconds).toBeGreaterThan(a[i - 1]!.seconds);
        expect(b[i]!.seconds).toBeCloseTo(x.seconds * 2, 9);
        expect(x.seconds).toBeCloseTo((pace * x.distanceM) / 1000, 9);
      });
      intervalTimes(pace + 1).forEach((x, i) => expect(x.seconds).toBeGreaterThan(a[i]!.seconds));
    });
  });

  it("intervalTimes: tempo spoza (0; 1800] lub nieskończone → pusta lista", () => {
    forAll(42, (rnd) => {
      expect(intervalTimes(-float(rnd, 0, 1000))).toEqual([]);
      expect(intervalTimes(float(rnd, 1800.01, 1e6))).toEqual([]);
    });
    expect(intervalTimes(Number.NaN)).toEqual([]);
    expect(intervalTimes(Number.POSITIVE_INFINITY)).toEqual([]);
  });

  it("trackSplitsTable: tempa rosną, czasy całkowite, rosnące po odcinku i niemalejące po tempie", () => {
    const rows = trackSplitsTable();
    rows.forEach((r, i) => {
      expect(r.splitSeconds).toHaveLength(TRACK_PACE_TABLE_DISTANCES_M.length);
      r.splitSeconds.forEach((s, j) => {
        expect(Number.isInteger(s)).toBe(true);
        if (j > 0) expect(s).toBeGreaterThan(r.splitSeconds[j - 1]!);
        if (i > 0) expect(s).toBeGreaterThanOrEqual(rows[i - 1]!.splitSeconds[j]!);
      });
      if (i > 0) expect(r.paceSecPerKm).toBeGreaterThan(rows[i - 1]!.paceSecPerKm);
    });
  });
});

describe("upał: tabela spowolnienia i punkt rosy", () => {
  it("tabela HEAT_SLOWDOWN jest ściśle rosnąca w sumie i niemalejąca w spowolnieniu", () => {
    HEAT_SLOWDOWN.forEach(([x, y], i) => {
      if (i === 0) return;
      expect(x).toBeGreaterThan(HEAT_SLOWDOWN[i - 1]![0]);
      expect(y).toBeGreaterThanOrEqual(HEAT_SLOWDOWN[i - 1]![1]);
    });
  });

  it("spowolnienie i suma komfortu rosną z temperaturą i wilgotnością jednocześnie", () => {
    forAll(43, (rnd) => {
      const t = float(rnd, 5, 34);
      const h = float(rnd, 1, 99);
      const t2 = t + float(rnd, 0, 35 - t);
      const h2 = h + float(rnd, 0, 100 - h);
      const lo = heatPaceAdjust(300, t, h)!;
      const hi = heatPaceAdjust(300, t2, h2)!;
      expect(hi.slowdownPct).toBeGreaterThanOrEqual(lo.slowdownPct);
      expect(hi.comfortSumF).toBeGreaterThanOrEqual(lo.comfortSumF);
      expect(hi.adjustedPaceSPerKm).toBeGreaterThanOrEqual(lo.adjustedPaceSPerKm);
    });
  });

  it("dewPointC: poza zakresem wilgotności null; w zakresie skończony i ≤ temperatura", () => {
    forAll(44, (rnd) => {
      const t = float(rnd, -20, 45);
      expect(dewPointC(t, float(rnd, 100.001, 300))).toBeNull();
      expect(dewPointC(t, float(rnd, -50, 0.999))).toBeNull();
      const d = dewPointC(t, float(rnd, 1, 100))!;
      expect(Number.isFinite(d)).toBe(true);
      expect(d).toBeLessThanOrEqual(t + 1e-9);
    });
  });
});

describe("fueling: cel węglowodanów i punkty odżywcze", () => {
  it("carbsTarget: zakres g/h i propozycja nie maleją z czasem; propozycja co 5 g", () => {
    forAll(45, (rnd) => {
      const a = float(rnd, 0, 20000);
      const b = a + float(rnd, 0, 20000);
      const ta = carbsTarget(a);
      const tb = carbsTarget(b);
      expect(tb.suggestedG).toBeGreaterThanOrEqual(ta.suggestedG);
      expect((tb.range?.min ?? 0) >= (ta.range?.min ?? 0)).toBe(true);
      expect((tb.range?.max ?? 0) >= (ta.range?.max ?? 0)).toBe(true);
      if (tb.range) expect(tb.suggestedG % 5).toBe(0);
      expect(tb.range === null).toBe(tb.cls === "none");
    });
  });

  it("carbsTarget: granice klas dokładnie na progach, zakresy poniżej sufitu", () => {
    expect(carbsTarget(FUELING_DEFAULTS.noneUnderMin * 60 - 1).cls).toBe("none");
    expect(carbsTarget(FUELING_DEFAULTS.noneUnderMin * 60).cls).toBe("mid");
    expect(carbsTarget(FUELING_DEFAULTS.midUnderMin * 60 - 1).cls).toBe("mid");
    expect(carbsTarget(FUELING_DEFAULTS.midUnderMin * 60).cls).toBe("long");
    expect(carbsTarget(Number.NaN).cls).toBe("none");
    expect(carbsTarget(-5).suggestedG).toBe(0);
    forAll(46, (rnd) => {
      const t = carbsTarget(float(rnd, 3600, 40000));
      expect(t.range!.max).toBeLessThanOrEqual(FUELING_DEFAULTS.maxCarbsPerHourG);
    });
  });

  it("defaultAidStations: rosnące, przed metą, dłuższy dystans ma te same punkty i nie mniej", () => {
    forAll(47, (rnd) => {
      const d = float(rnd, 0, 100);
      const d2 = d + float(rnd, 0, 50);
      const every = float(rnd, 2, 10);
      const a = defaultAidStations(d, every);
      const b = defaultAidStations(d2, every);
      expect(b.length).toBeGreaterThanOrEqual(a.length);
      b.forEach((km, i) => {
        expect(km).toBeLessThan(d2);
        if (i > 0) expect(km).toBeGreaterThan(b[i - 1]!);
      });
    });
  });
});

describe("strefy tętna z HRmax i zaokrąglanie", () => {
  it("hrZonesFromHrmax: min ≤ max, skala liniowa (podwojone HRmax ≈ podwojone granice)", () => {
    forAll(48, (rnd) => {
      const hr = int(rnd, 120, 220);
      const zones = hrZonesFromHrmax(hr);
      const doubled = hrZonesFromHrmax(hr * 2);
      expect(zones.length).toBeGreaterThan(0);
      zones.forEach((z, i) => {
        if (z.min !== null && z.max !== null) expect(z.min).toBeLessThanOrEqual(z.max);
        const d = doubled[i]!;
        expect(d.code).toBe(z.code);
        if (z.min !== null) expect(Math.abs(d.min! - 2 * z.min)).toBeLessThanOrEqual(1);
        if (z.max !== null) expect(Math.abs(d.max! - 2 * z.max)).toBeLessThanOrEqual(1);
      });
    });
  });

  it("round1/round2: idempotentne, monotoniczne, błąd ≤ pół kroku", () => {
    forAll(49, (rnd) => {
      const x = float(rnd, -1000, 1000);
      const y = x + float(rnd, 0, 10);
      expect(round1(round1(x))).toBeCloseTo(round1(x), 9);
      expect(round2(round2(x))).toBeCloseTo(round2(x), 9);
      expect(round1(y)).toBeGreaterThanOrEqual(round1(x));
      expect(round2(y)).toBeGreaterThanOrEqual(round2(x));
      expect(Math.abs(round1(x) - x)).toBeLessThanOrEqual(0.05 + 1e-9);
      expect(Math.abs(round2(x) - x)).toBeLessThanOrEqual(0.005 + 1e-9);
    });
  });
});
