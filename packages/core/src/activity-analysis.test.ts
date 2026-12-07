import { describe, expect, it } from "vitest";
import { chartSeries, detectIntervals, hrDrift, hrBandsView, splits, timeInHrBands, timeInHrZones } from "./activity-analysis";
import { syntheticSamples, type SyntheticSegment } from "./activity-fixtures";
import { hrBands, hrZonesFromHrmax, resolveHrZones } from "./zones";

const pace = (sPerKm: number) => 1000 / sPerKm;

describe("splits", () => {
  it("co 1 km po czasie ruchu, ostatni niepełny", () => {
    const samples = syntheticSamples([{ durationS: 1320, speed: pace(240), hr: [140, 150], climbM: 11 }]);
    const result = splits(samples);
    expect(result).toHaveLength(6);
    for (const s of result.slice(0, 5)) {
      expect(s.distanceM).toBe(1000);
      expect(s.durationS).toBeCloseTo(240, 0);
      expect(s.paceSPerKm).toBeCloseTo(240, 0);
      expect(s.partial).toBe(false);
    }
    const last = result[5]!;
    expect(last.partial).toBe(true);
    expect(last.distanceM).toBeCloseTo(500, -1);
    expect(last.paceSPerKm).toBeCloseTo(240, 0);
    expect(result[0]!.avgHr!).toBeGreaterThan(139);
    expect(result[4]!.avgHr!).toBeGreaterThan(result[0]!.avgHr!);
    expect(result[0]!.elevationDeltaM!).toBeCloseTo(2, 0);
  });

  it("postój na światłach nie psuje splitu (czas ruchu)", () => {
    const samples = syntheticSamples([
      { durationS: 360, speed: pace(240) },
      { durationS: 45, speed: 0 },
      { durationS: 600, speed: pace(240) },
    ]);
    const result = splits(samples);
    expect(result[1]!.durationS).toBeCloseTo(240, 0);
  });

  it("rzadki zapis (co 10 s) też daje równe splity", () => {
    const samples = syntheticSamples([{ durationS: 1200, speed: pace(300) }], { stepS: 10 });
    expect(splits(samples).map((s) => Math.round(s.durationS))).toEqual([300, 300, 300, 300]);
  });
});

describe("chartSeries", () => {
  it("tempo wygładzone, liczba punktów ograniczona", () => {
    const samples = syntheticSamples([{ durationS: 3600, speed: pace(300), hr: [130, 150] }]);
    const points = chartSeries(samples, { maxPoints: 200 });
    expect(points).toHaveLength(200);
    expect(points[100]!.pace!).toBeCloseTo(300, 0);
    expect(points[199]!.km).toBeCloseTo(12, 1);
  });
});

describe("hrDrift", () => {
  it("równe tempo, tętno rośnie 140 → 150: dryf dodatni, tempo równe", () => {
    const samples = syntheticSamples([{ durationS: 3600, speed: pace(300), hr: [138, 152] }]);
    const drift = hrDrift(samples)!;
    expect(drift.steady).toBe(true);
    expect(Math.abs(drift.paceChangePct)).toBeLessThan(0.5);
    expect(drift.hrChangePct).toBeGreaterThan(3);
    expect(drift.decouplingPct).toBeGreaterThan(3);
    expect(drift.decouplingPct).toBeLessThan(8);
  });

  it("interwały to nie jest równe tempo", () => {
    const segments: SyntheticSegment[] = [{ durationS: 600, speed: 3, hr: [120, 140] }];
    for (let i = 0; i < 8; i++) segments.push({ durationS: 180, speed: 5, hr: [150, 175] }, { durationS: 120, speed: 2.5, hr: [175, 140] });
    const drift = hrDrift(syntheticSamples(segments));
    expect(drift?.steady).toBe(false);
  });

  it("za krótko albo bez tętna → null", () => {
    expect(hrDrift(syntheticSamples([{ durationS: 900, speed: 3, hr: [140, 145] }]))).toBeNull();
    expect(hrDrift(syntheticSamples([{ durationS: 3600, speed: 3 }]))).toBeNull();
  });
});

function intervalSession(options: { restSpeed: number; pausedRest?: boolean; repPaces?: number[] }) {
  const repPaces = options.repPaces ?? [200, 200, 200, 200, 200, 200];
  const segments: SyntheticSegment[] = [{ durationS: 900, speed: 3, hr: [110, 140] }];
  repPaces.forEach((p, i) => {
    segments.push({ durationS: 180, speed: pace(p), hr: [145, 172 + i] });
    if (i < repPaces.length - 1) {
      segments.push({ durationS: 90, speed: options.restSpeed, hr: [172 + i, 128], paused: options.pausedRest });
    }
  });
  segments.push({ durationS: 600, speed: 3, hr: [140, 125] });
  return syntheticSamples(segments, { withDistance: true });
}

describe("detectIntervals", () => {
  it("6 × 3 min z truchtem: odcinki, przerwy i restytucja", () => {
    const result = detectIntervals(intervalSession({ restSpeed: 2.5 }))!;
    expect(result.reps).toHaveLength(6);
    expect(result.rests).toHaveLength(5);
    for (const rep of result.reps) {
      expect(Math.abs(rep.durationS - 180)).toBeLessThanOrEqual(6);
      expect(rep.paceSPerKm).toBeGreaterThan(195);
      expect(rep.paceSPerKm).toBeLessThan(215);
      expect(rep.maxHr!).toBeGreaterThanOrEqual(170);
    }
    const rest = result.rests[0]!;
    expect(Math.abs(rest.durationS - 90)).toBeLessThanOrEqual(6);
    expect(rest.stationary).toBe(false);
    expect(rest.pausedS).toBe(0);
    expect(rest.hrDrop!).toBeGreaterThan(30);
    expect(rest.hrDrop60!).toBeGreaterThan(15);
    expect(result.spread.rangeSPerKm).toBeLessThan(5);
  });

  it("auto-pauza w przerwie: przerwa ma prawdziwą długość (z zegara), choć zegarek nie zapisywał", () => {
    const result = detectIntervals(intervalSession({ restSpeed: 0, pausedRest: true }))!;
    expect(result.reps).toHaveLength(6);
    for (const rest of result.rests) {
      expect(Math.abs(rest.durationS - 90)).toBeLessThanOrEqual(3);
      expect(rest.stationary).toBe(true);
      expect(rest.pausedS).toBeGreaterThan(80);
      expect(rest.hrEnd).not.toBeNull();
    }
    for (const rep of result.reps) expect(Math.abs(rep.durationS - 180)).toBeLessThanOrEqual(6);
  });

  it("rozrzut powtórzeń: ostatni szybciej od pierwszego", () => {
    const result = detectIntervals(intervalSession({ restSpeed: 2, repPaces: [210, 206, 208, 204, 205, 200] }))!;
    expect(result.spread.lastVsFirstSPerKm).toBeLessThan(-7);
    expect(result.spread.rangeSPerKm).toBeGreaterThan(7);
    expect(result.spread.paceCvPct).toBeGreaterThan(0.5);
    expect(result.spread.distanceCvPct).toBeLessThan(5);
  });

  it("bieg ciągły → brak interwałów", () => {
    expect(detectIntervals(syntheticSamples([{ durationS: 3600, speed: 3.3, hr: [140, 150] }]))).toBeNull();
  });

  it("próg tempa z parametru", () => {
    const result = detectIntervals(intervalSession({ restSpeed: 2.5 }), { thresholdPaceSPerKm: 240 })!;
    expect(result.reps).toHaveLength(6);
    expect(result.thresholdSpeed).toBeCloseTo(1000 / 240, 5);
  });
});

describe("timeInHrZones", () => {
  it("czas w strefach z parametrów; pauzy się nie liczą", () => {
    const samples = syntheticSamples([
      { durationS: 600, speed: 3, hr: [130, 130] },
      { durationS: 300, speed: 0, paused: true },
      { durationS: 600, speed: 3.5, hr: [165, 165] },
    ]);
    const zones = [
      { code: "E", min: null, max: 140 },
      { code: "T", min: 160, max: 170 },
    ];
    const result = timeInHrZones(samples, zones);
    expect(result.zones[0]).toMatchObject({ code: "E", seconds: 600 });
    expect(result.zones[1]!.seconds).toBeCloseTo(599, -1);
    expect(result.totalS).toBeCloseTo(1200, -1);
    expect(result.outsideS).toBeLessThanOrEqual(1);
  });

  it("działa ze strefami z zones.ts", () => {
    const samples = syntheticSamples([{ durationS: 600, speed: 3, hr: [140, 140] }]);
    const result = timeInHrZones(samples, hrZonesFromHrmax(190));
    expect(result.totalS).toBe(600);
    expect(result.zones.some((z) => z.seconds === 600)).toBe(true);
  });
});

describe("hrBands / timeInHrBands (#1550)", () => {
  it("cuts disjoint bands at the tops of E, Z2 and Q", () => {
    expect(hrBands(resolveHrZones({ hrmax: 190, lthr: 172 }))).toEqual([
      { code: "easy", min: null, max: 154 },
      { code: "steady", min: 155, max: 162 },
      { code: "threshold", min: 163, max: 176 },
      { code: "hard", min: 177, max: null },
    ]);
  });
  it("works from HRmax alone and returns null without zones", () => {
    const b = hrBands(resolveHrZones({ hrmax: 190 }))!;
    expect(b.map((x) => x.code)).toEqual(["easy", "steady", "threshold", "hard"]);
    for (let i = 1; i < b.length; i++) expect(b[i]!.min).toBe(b[i - 1]!.max! + 1);
    expect(hrBands(null)).toBeNull();
    expect(hrBands({ source: "hrmax", zones: [] })).toBeNull();
  });
  it("shares add up to 1 and nothing falls outside", () => {
    const samples = syntheticSamples([
      { durationS: 600, speed: 3, hr: [130, 130] },
      { durationS: 300, speed: 3.5, hr: [158, 158] },
      { durationS: 300, speed: 4, hr: [185, 185] },
    ]);
    const r = timeInHrBands(samples, resolveHrZones({ hrmax: 190, lthr: 172 }))!;
    expect(r.outsideS).toBe(0);
    expect(r.zones.reduce((s, z) => s + z.share, 0)).toBeCloseTo(1, 6);
    expect(r.zones.map((z) => Math.round(z.seconds / 100))).toEqual([6, 3, 0, 3]);
  });
  it("reports no time when the samples have no heart rate", () => {
    const r = timeInHrBands(syntheticSamples([{ durationS: 300, speed: 3 }]), resolveHrZones({ hrmax: 190 }))!;
    expect(r.totalS).toBe(0);
  });
});

describe("hrBandsView (#1644)", () => {
  const withHr = syntheticSamples([
    { durationS: 600, speed: 3, hr: [130, 130] },
    { durationS: 300, speed: 4, hr: [185, 185] },
  ]);
  const set = resolveHrZones({ hrmax: 190, lthr: 172 });
  it("shows four bands with bpm ranges and time", () => {
    const v = hrBandsView(withHr, set, "file");
    expect(v.kind).toBe("bands");
    if (v.kind !== "bands") return;
    expect(v.rows.map((r) => r.code)).toEqual(["easy", "steady", "threshold", "hard"]);
    expect(v.rows[0]).toMatchObject({ min: null, max: 154 });
    expect(v.rows[3]).toMatchObject({ min: 177, max: null });
    expect(Math.round(v.rows[0]!.seconds / 100)).toBe(6);
  });
  it("is hidden without heart rate", () => {
    expect(hrBandsView(syntheticSamples([{ durationS: 300, speed: 3 }]), set).kind).toBe("hidden");
    expect(hrBandsView(undefined, set).kind).toBe("hidden");
  });
  it("prompts for zones when the profile has none", () => {
    expect(hrBandsView(withHr, null).kind).toBe("noZones");
  });
  it("excludes Strava rows", () => {
    expect(hrBandsView(withHr, set, "strava").kind).toBe("hidden");
  });
});
