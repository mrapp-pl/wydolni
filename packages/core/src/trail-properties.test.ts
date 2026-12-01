// Testy „złotych wartości” i właściwościowe dla kalkulatorów górskich (km-effort, limit na punkcie kontrolnym,
// międzyczasy na trasie, VAM). Wartości liczone ręcznie z reguły km-effort = km + D+/100.
// Generator mulberry32 z ustalonym ziarnem: każdy przebieg jest powtarzalny.
import { describe, expect, it } from "vitest";
import { cutoffMargin, effortSplits, kmEffort, verticalSpeed, type AidPoint } from "./calculators";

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

function forAll(seed: number, body: (rnd: () => number) => void, cases = 200): void {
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

function randomPoints(rnd: () => number): AidPoint[] {
  const n = 1 + Math.floor(rnd() * 12);
  let km = 0;
  let gain = 0;
  const points: AidPoint[] = [];
  for (let i = 0; i < n; i++) {
    km += float(rnd, 0.5, 25);
    gain += rnd() < 0.2 ? 0 : float(rnd, 0, 1500);
    points.push({ km, gainM: gain });
  }
  return points;
}

describe("kmEffort — złote wartości (km + D+/100)", () => {
  it("UTMB-podobna trasa: 171 km, 10000 m D+ → 271 km-effort", () => {
    const r = kmEffort(171, 10000)!;
    expect(r.effortKm).toBeCloseTo(271, 10);
    expect(r.fromGainKm).toBeCloseTo(100, 10);
    expect(r.paceSecPerEffortKm).toBeNull();
  });
  it("płaski bieg: km-effort = dystans, tempo = zwykłe tempo", () => {
    const r = kmEffort(10, 0, 3000)!;
    expect(r.effortKm).toBe(10);
    expect(r.paceSecPerEffortKm).toBe(300);
  });
  it("tempo na km-effort: 30 km, 1500 m D+, 6 h → 360 min / 45 = 480 s", () => {
    expect(kmEffort(30, 1500, 6 * 3600)!.paceSecPerEffortKm).toBeCloseTo(480, 10);
  });
});

describe("kmEffort — właściwości", () => {
  it("rośnie z dystansem i z przewyższeniem, nigdy nie jest mniejszy niż dystans", () => {
    forAll(11, (rnd) => {
      const d = float(rnd, 0.1, 300);
      const g = float(rnd, 0, 12000);
      const base = kmEffort(d, g)!;
      expect(base.effortKm).toBeGreaterThanOrEqual(d);
      expect(kmEffort(d + 1, g)!.effortKm).toBeGreaterThan(base.effortKm);
      expect(kmEffort(d, g + 10)!.effortKm).toBeGreaterThan(base.effortKm);
      expect(base.effortKm).toBeCloseTo(d + base.fromGainKm, 9);
    });
  });
  it("tempo × km-effort = czas (round-trip) i krótszy czas = szybsze tempo", () => {
    forAll(12, (rnd) => {
      const d = float(rnd, 1, 200);
      const g = float(rnd, 0, 8000);
      const t = float(rnd, 600, 40 * 3600);
      const r = kmEffort(d, g, t)!;
      expect(r.paceSecPerEffortKm! * r.effortKm).toBeCloseTo(t, 6);
      expect(kmEffort(d, g, t * 0.9)!.paceSecPerEffortKm!).toBeLessThan(r.paceSecPerEffortKm!);
    });
  });
});

describe("cutoffMargin — złote wartości i właściwości", () => {
  it("30 km, 1500 m D+, limit 6 h: 45 km-effort, wymagane 480 s/km-effort i 720 s/km", () => {
    const r = cutoffMargin(30, 1500, 6 * 3600)!;
    expect(r.effortKm).toBeCloseTo(45, 10);
    expect(r.requiredPaceSecPerEffortKm).toBeCloseTo(480, 10);
    expect(r.requiredPaceSecPerKm).toBeCloseTo(720, 10);
    expect(r.estimatedSeconds).toBeNull();
    expect(r.marginSeconds).toBeNull();
  });
  it("zapas = limit − czas z własnego tempa; własne tempo równe wymaganemu daje zapas 0", () => {
    forAll(21, (rnd) => {
      const d = float(rnd, 1, 150);
      const g = float(rnd, 0, 8000);
      const cutoff = float(rnd, 1800, 30 * 3600);
      const req = cutoffMargin(d, g, cutoff)!;
      const own = cutoffMargin(d, g, cutoff, req.requiredPaceSecPerEffortKm)!;
      expect(Math.abs(own.marginSeconds!)).toBeLessThan(1e-6);
      const slower = cutoffMargin(d, g, cutoff, req.requiredPaceSecPerEffortKm * 1.1)!;
      expect(slower.marginSeconds!).toBeLessThan(0);
      const faster = cutoffMargin(d, g, cutoff, req.requiredPaceSecPerEffortKm * 0.9)!;
      expect(faster.marginSeconds!).toBeGreaterThan(0);
      expect(faster.marginSeconds! + faster.estimatedSeconds!).toBeCloseTo(cutoff, 6);
    });
  });
  it("więcej przewyższenia = niższe wymagane tempo na km-effort, to samo na km nie zależy od D+", () => {
    forAll(22, (rnd) => {
      const d = float(rnd, 1, 100);
      const g = float(rnd, 0, 5000);
      const cutoff = float(rnd, 1800, 20 * 3600);
      const a = cutoffMargin(d, g, cutoff)!;
      const b = cutoffMargin(d, g + 500, cutoff)!;
      expect(b.requiredPaceSecPerEffortKm).toBeLessThan(a.requiredPaceSecPerEffortKm);
      expect(b.requiredPaceSecPerKm).toBeCloseTo(a.requiredPaceSecPerKm, 9);
    });
  });
});

describe("effortSplits — złote wartości i właściwości", () => {
  it("dwa odcinki: płaski 10 km (10 ke) i 10 km z 1000 m D+ (20 ke), cel 3 h → 1 h i 2 h", () => {
    const rows = effortSplits(
      [
        { km: 10, gainM: 0 },
        { km: 20, gainM: 1000 },
      ],
      3 * 3600,
    )!;
    expect(rows[0]!.sectionSeconds).toBeCloseTo(3600, 6);
    expect(rows[1]!.sectionSeconds).toBeCloseTo(7200, 6);
    expect(rows[1]!.cumulativeSeconds).toBeCloseTo(3 * 3600, 6);
    expect(rows[0]!.paceSecPerKm).toBeCloseTo(360, 6);
    expect(rows[1]!.paceSecPerKm).toBeCloseTo(720, 6);
  });
  it("ostatni czas narastająco = cel, czasy odcinków sumują się do celu i są dodatnie", () => {
    forAll(31, (rnd) => {
      const pts = randomPoints(rnd);
      const target = float(rnd, 600, 40 * 3600);
      const rows = effortSplits(pts, target)!;
      expect(rows).toHaveLength(pts.length);
      expect(rows[rows.length - 1]!.cumulativeSeconds).toBeCloseTo(target, 6);
      expect(rows.reduce((s, r) => s + r.sectionSeconds, 0)).toBeCloseTo(target, 6);
      expect(rows.reduce((s, r) => s + r.sectionKm, 0)).toBeCloseTo(pts[pts.length - 1]!.km, 9);
      for (let i = 0; i < rows.length; i++) {
        expect(rows[i]!.sectionSeconds).toBeGreaterThan(0);
        if (i > 0) expect(rows[i]!.cumulativeSeconds).toBeGreaterThan(rows[i - 1]!.cumulativeSeconds);
      }
    });
  });
  it("skalowanie celu skaluje wszystkie czasy; wolniejszy cel = żaden punkt nie jest szybszy", () => {
    forAll(32, (rnd) => {
      const pts = randomPoints(rnd);
      const target = float(rnd, 600, 20 * 3600);
      const a = effortSplits(pts, target)!;
      const b = effortSplits(pts, target * 1.5)!;
      a.forEach((row, i) => {
        expect(b[i]!.cumulativeSeconds).toBeCloseTo(row.cumulativeSeconds * 1.5, 6);
        expect(b[i]!.paceSecPerKm).toBeGreaterThan(row.paceSecPerKm);
      });
    });
  });
  it("odcinek z większym D+ przy tej samej długości dostaje więcej czasu", () => {
    const rows = effortSplits(
      [
        { km: 5, gainM: 100 },
        { km: 10, gainM: 600 },
      ],
      7200,
    )!;
    expect(rows[1]!.sectionSeconds).toBeGreaterThan(rows[0]!.sectionSeconds);
  });
  it("odrzuca: >50 punktów, NaN/Infinity, km nierosnące, D+ malejące", () => {
    const many = Array.from({ length: 51 }, (_, i) => ({ km: i + 1, gainM: 0 }));
    expect(effortSplits(many, 3600)).toBeNull();
    expect(effortSplits([{ km: Infinity, gainM: 0 }], 3600)).toBeNull();
    expect(effortSplits([{ km: 5, gainM: NaN }], 3600)).toBeNull();
    expect(effortSplits([{ km: 5, gainM: 0 }], Infinity)).toBeNull();
    expect(effortSplits([{ km: 5, gainM: 0 }, { km: 5, gainM: 0 }], 3600)).toBeNull();
    expect(effortSplits([{ km: 5, gainM: 100 }, { km: 9, gainM: 99 }], 3600)).toBeNull();
  });
  it("dokładnie 50 punktów jest dozwolone", () => {
    const fifty = Array.from({ length: 50 }, (_, i) => ({ km: i + 1, gainM: i * 10 }));
    expect(effortSplits(fifty, 36000)).toHaveLength(50);
  });
});

describe("verticalSpeed — złote wartości i właściwości", () => {
  it("600 m w 1 h = 600 m/h, 1000 m D+ zajmie 6000 s", () => {
    const r = verticalSpeed(600, 3600)!;
    expect(r.metersPerHour).toBeCloseTo(600, 10);
    expect(r.secondsPer1000m).toBeCloseTo(6000, 8);
  });
  it("krótszy czas = większa prędkość pionowa; m/h × s/1000 m = 3,6 mln", () => {
    forAll(41, (rnd) => {
      const g = float(rnd, 10, 3000);
      const t = float(rnd, 300, 6 * 3600);
      const a = verticalSpeed(g, t)!;
      expect(verticalSpeed(g, t * 0.8)!.metersPerHour).toBeGreaterThan(a.metersPerHour);
      expect(a.metersPerHour * a.secondsPer1000m).toBeCloseTo(3_600_000, 3);
    });
  });
  it("zero, ujemne i nie-liczby → null", () => {
    expect(verticalSpeed(0, 3600)).toBeNull();
    expect(verticalSpeed(-5, 3600)).toBeNull();
    expect(verticalSpeed(100, 0)).toBeNull();
    expect(verticalSpeed(100, NaN)).toBeNull();
    expect(verticalSpeed(Infinity, 3600)).toBeNull();
  });
});
