import { describe, expect, it } from "vitest";
import { syntheticCourseGpx } from "./activity-fixtures";
import { courseProfile, parseCourseGpx } from "./course";
import { predictRace } from "./predict";
import {
  basisFromSource,
  effortPacingPlan,
  pacingPlan,
  proposeZonesFromRace,
  racePrediction,
  resultVsPrediction,
  t10kFromRace,
} from "./race-plan";
import { formatDuration, formatPace } from "./time";

describe("racePrediction", () => {
  it("bez historii = surowy przedział Riegel/wzór", () => {
    const p = racePrediction({ basis: { distanceKm: 10, timeS: 40 * 60 }, distanceKm: 21.0975 })!;
    const raw = predictRace(2400, 10, 21.0975)!;
    expect(p.calibrated).toBe(false);
    expect(p.range).toEqual(raw.range);
    expect(p.targetS).toBeCloseTo((raw.range.fast + raw.range.slow) / 2, 6);
  });

  it("od 2 startów przesuwa przedział o medianę wynik/prognoza", () => {
    const history = [
      { predicted: { fast: 1000, slow: 1000 }, actualSeconds: 1030 },
      { predicted: { fast: 2000, slow: 2000 }, actualSeconds: 2060 },
    ];
    const p = racePrediction({ basis: { distanceKm: 10, timeS: 2400 }, distanceKm: 10, history })!;
    expect(p.calibrated).toBe(true);
    expect(p.calibration?.factor).toBeCloseTo(1.03, 6);
    expect(p.range.fast).toBeCloseTo(p.raw.range.fast * 1.03, 6);
    // jeden start nie wystarcza
    expect(racePrediction({ basis: { distanceKm: 10, timeS: 2400 }, distanceKm: 10, history: history.slice(0, 1) })!.calibrated).toBe(false);
  });

  it("przewyższenie wydłuża prognozę", () => {
    const flat = racePrediction({ basis: { distanceKm: 10, timeS: 2400 }, distanceKm: 10 })!;
    const hilly = racePrediction({ basis: { distanceKm: 10, timeS: 2400 }, distanceKm: 10, elevationGainM: 100 })!;
    expect(hilly.courseS).toBeGreaterThan(0);
    expect(hilly.range.fast - flat.range.fast).toBeCloseTo(hilly.courseS, 6);
  });

  it("wynik bazowy z profilu", () => {
    expect(basisFromSource({ kind: "10k", timeSeconds: 2400 })).toEqual({ distanceKm: 10, timeS: 2400 });
    expect(basisFromSource({ kind: "test30", distanceKm: 7.5 })).toEqual({ distanceKm: 7.5, timeS: 1800 });
    expect(basisFromSource({ kind: "5k", timeSeconds: 0 })).toBeNull();
  });
});

describe("pacingPlan", () => {
  it("10 km na 40:00: równe 4:00/km, czas łączny co km, limit km 1", () => {
    const plan = pacingPlan({ distanceKm: 10, targetS: 2400, hrmax: 200 })!;
    expect(plan.rows).toHaveLength(10);
    expect(formatPace(plan.paceSecPerKm)).toBe("4:00");
    expect(formatDuration(plan.rows[4]!.cumulativeS)).toBe("20:00");
    expect(formatDuration(plan.rows.at(-1)!.cumulativeS)).toBe("40:00");
    expect(plan.firstKmLimit).toBe(plan.paceSecPerKm);
    expect(plan.hrLimit).toEqual({ bpm: 190, untilKm: 5 });
  });

  it("półmaraton: ostatni odcinek 0,1 km i cel na środek przedziału", () => {
    const plan = pacingPlan({ distanceKm: 21.0975, range: { fast: 5100, slow: 5220 } })!;
    expect(plan.targetS).toBe(5160);
    expect(plan.rows).toHaveLength(22);
    expect(plan.rows.at(-1)).toMatchObject({ marker: 21.1 });
    expect(plan.rows.at(-1)!.segmentKm).toBeCloseTo(0.0975, 6);
    expect(plan.rows.at(-1)!.cumulativeS).toBe(5160);
    expect(plan.hrLimit).toBeNull();
  });

  it("niepoprawne dane = null", () => {
    expect(pacingPlan({ distanceKm: 10 })).toBeNull();
    expect(pacingPlan({ distanceKm: 0, targetS: 100 })).toBeNull();
  });
});

describe("po starcie", () => {
  it("T10K z wyniku 5K/10K/HM i z innego dystansu przez wzór", () => {
    expect(t10kFromRace(10, 2400)).toBeCloseTo(240, 6);
    expect(t10kFromRace(5, 1200)).toBeCloseTo(240 * 1.04, 6);
    const fromHm = t10kFromRace(21.0975, 5400)!;
    expect(fromHm).toBeCloseTo(5400 / 21.0975 / 1.045, 6);
    const from15 = t10kFromRace(15, 3700)!;
    expect(from15).toBeGreaterThan(220);
    expect(from15).toBeLessThan(3700 / 15);
  });

  it("propozycja nowych temp z różnicą względem obecnych", () => {
    const p = proposeZonesFromRace({ distanceKm: 10, timeS: 2340, currentT10k: 240 })!;
    expect(p.t10k).toBeCloseTo(234, 6);
    expect(p.deltaSecPerKm).toBeCloseTo(-6, 6);
    expect(proposeZonesFromRace({ distanceKm: 10, timeS: 2340 })!.deltaSecPerKm).toBeNull();
    // "1:45" once saved as 1 min 45 s for a half marathon: no paces from it
    expect(proposeZonesFromRace({ distanceKm: 21.0975, timeS: 105 })).toBeNull();
  });

  it("wynik względem prognozy", () => {
    expect(resultVsPrediction({ fast: 100, slow: 110 }, 105)).toBe("within");
    expect(resultVsPrediction({ fast: 100, slow: 110 }, 111)).toBe("slower");
    expect(resultVsPrediction({ fast: 100, slow: 110 }, 99)).toBe("faster");
  });
});

describe("effortPacingPlan", () => {
  const profileOf = (elev: (km: number) => number, km = 10) => {
    const p = courseProfile(parseCourseGpx(syntheticCourseGpx(km, elev)));
    if (!p) throw new Error("profile");
    return p;
  };
  const hilly = profileOf((km) => 100 + (km > 3 && km < 6 ? (km - 3) * 20 : km >= 6 ? 60 - (km - 6) * 30 : 0));

  it("suma czasów odcinków = czas docelowy dla każdej polityki", () => {
    for (const policy of ["even-effort", "bank", "negative-split"] as const) {
      const plan = effortPacingPlan(hilly, 3000, policy)!;
      const sum = plan.rows.reduce((a, r) => a + r.paceSecPerKm * r.segmentKm, 0);
      expect(sum).toBeCloseTo(3000, 6);
      expect(plan.rows.at(-1)!.cumulativeS).toBe(3000);
    }
  });

  it("płaska trasa = równe tempo", () => {
    const flat = profileOf(() => 100);
    const plan = effortPacingPlan(flat, 3000)!;
    for (const r of plan.rows) expect(r.paceSecPerKm).toBeCloseTo(300, 6);
  });

  it("podbieg wolniej, zbieg szybciej niż średnie", () => {
    const plan = effortPacingPlan(hilly, 3000)!;
    const up = plan.rows.find((r) => r.terrain === "up")!;
    const down = plan.rows.find((r) => r.terrain === "down")!;
    expect(up.paceSecPerKm).toBeGreaterThan(plan.effortPaceSecPerKm);
    expect(down.paceSecPerKm).toBeLessThan(plan.effortPaceSecPerKm);
  });

  it("bank: pierwsza połowa szybciej, negative split: wolniej niż równy wysiłek", () => {
    const flat = profileOf(() => 100);
    const even = effortPacingPlan(flat, 3000)!;
    const bank = effortPacingPlan(flat, 3000, "bank")!;
    const neg = effortPacingPlan(flat, 3000, "negative-split")!;
    expect(bank.rows[2]!.paceSecPerKm).toBeLessThan(even.rows[2]!.paceSecPerKm);
    expect(bank.rows[8]!.paceSecPerKm).toBeGreaterThan(even.rows[8]!.paceSecPerKm);
    expect(neg.rows[2]!.paceSecPerKm).toBeGreaterThan(even.rows[2]!.paceSecPerKm);
    expect(neg.rows[8]!.paceSecPerKm).toBeLessThan(even.rows[8]!.paceSecPerKm);
  });

  it("tempo km po km formatowane bez „4:60”", () => {
    const plan = effortPacingPlan(hilly, 3017, "bank")!;
    for (const r of plan.rows) expect(formatPace(r.paceSecPerKm)).not.toMatch(/:60/);
  });

  it("nieprawidłowy cel → null", () => {
    expect(effortPacingPlan(hilly, 0)).toBeNull();
  });
});
