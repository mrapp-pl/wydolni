import { describe, expect, it } from "vitest";
import { syntheticCourseGpx, syntheticGpx, syntheticSamples } from "./activity-fixtures";
import { ActivityParseError } from "./activity-model";
import { courseProfile, courseSegments, elevationAt, gradeAt, parseCourseGpx, profileFromPoints, scaleProfile } from "./course";
import { pacingPlan, racePrediction } from "./race-plan";

/** Półmaraton z pagórkami: podbieg 40 m na km 5–6, zbieg na km 6–7, potem fale. */
const hilly = (km: number) => {
  if (km < 5) return 120;
  if (km < 6) return 120 + (km - 5) * 40;
  if (km < 7) return 160 - (km - 6) * 40;
  return 120 + 8 * Math.sin(((km - 7) / 2) * Math.PI);
};

describe("parseCourseGpx", () => {
  it("czyta trasę bez czasu (ślad i <rte>) z nazwą", () => {
    const track = parseCourseGpx(syntheticCourseGpx(2, () => 100, { name: "Pętla &amp; meta" }));
    expect(track.name).toBe("Pętla & meta");
    expect(track.points.length).toBe(81);
    expect(track.points[0]).toEqual({ lat: 52.2, lon: 21, ele: 100 });
    const route = parseCourseGpx(syntheticCourseGpx(1, () => 50, { route: true }));
    expect(route.points.length).toBe(41);
  });

  it("czyta też zapis biegu z czasem (czas pomija)", () => {
    const samples = syntheticSamples([{ durationS: 600, speed: 3, climbM: 20 }]);
    const track = parseCourseGpx(syntheticGpx(samples, { startedAt: "2026-11-02T06:30:00Z" }));
    expect(track.points.length).toBe(samples.length);
  });

  it("odrzuca pusty plik i nie-GPX", () => {
    expect(() => parseCourseGpx("")).toThrow(ActivityParseError);
    expect(() => parseCourseGpx("<kml></kml>")).toThrow(ActivityParseError);
    expect(() => parseCourseGpx('<gpx><trk><trkseg><trkpt lat="52" lon="21"/></trkseg></trk></gpx>')).toThrow(ActivityParseError);
  });
});

describe("courseProfile", () => {
  const profile = courseProfile(parseCourseGpx(syntheticCourseGpx(21.1, hilly)))!;

  it("profil co 100 m, dystans i przewyższenie", () => {
    expect(profile.distanceM / 1000).toBeCloseTo(21.1, 1);
    expect(profile.points[1]![0]).toBe(100);
    expect(profile.points.at(-1)![0]).toBe(profile.distanceM);
    // 40 m podbiegu + fale co 4 km (≈ 3,5 fali × 16 m w górę na ostatnich 14 km)
    expect(profile.gainM).toBeGreaterThan(85);
    expect(profile.gainM).toBeLessThan(100);
    expect(profile.maxEleM).toBeCloseTo(160, -1);
    expect(profile.minEleM).toBeGreaterThan(100);
  });

  it("wygładzanie gasi szum wysokości (±1,5 m co punkt)", () => {
    const noisy = courseProfile(parseCourseGpx(syntheticCourseGpx(5, (km) => 100 + (Math.round(km * 1000) % 50 === 0 ? 1.5 : -1.5))))!;
    expect(noisy.gainM).toBeLessThan(5);
  });

  it("brak wysokości albo zbyt krótka trasa → null", () => {
    expect(courseProfile({ name: null, points: [{ lat: 52, lon: 21 }, { lat: 52.01, lon: 21 }] })).toBeNull();
    expect(courseProfile(parseCourseGpx(syntheticCourseGpx(0.1, () => 100)))).toBeNull();
  });

  it("skalowanie do dystansu oficjalnego zachowuje przewyższenie", () => {
    const scaled = scaleProfile(profile, 21.0975);
    expect(scaled.distanceM).toBe(21098);
    expect(scaled.gainM).toBe(profile.gainM);
  });

  it("wysokość i nachylenie w punkcie", () => {
    expect(Math.abs(elevationAt(profile, 5500) - 140)).toBeLessThan(1.5);
    expect(gradeAt(profile, 5300)).toBeCloseTo(4, 0);
    expect(gradeAt(profile, 6300)).toBeCloseTo(-4, 0);
    expect(gradeAt(profile, 2000)).toBeCloseTo(0, 1);
  });

  it("odtworzenie z zapisanych punktów i odrzucenie śmieci", () => {
    expect(profileFromPoints(profile.points)!.gainM).toBe(profile.gainM);
    expect(profileFromPoints([[0, 1], [0, 2]])).toBeNull();
    expect(profileFromPoints([[0, 1], ["x", 2]])).toBeNull();
    expect(profileFromPoints([[0, 1]])).toBeNull();
  });
});

describe("courseSegments + plan tempa na wysiłek", () => {
  const profile = scaleProfile(courseProfile(parseCourseGpx(syntheticCourseGpx(21.1, hilly)))!, 21.0975);
  const segments = courseSegments(profile);

  it("odcinki km po km z terenem i kosztem", () => {
    expect(segments).toHaveLength(22);
    expect(segments.at(-1)!.toKm).toBeCloseTo(21.098, 3);
    expect(segments[5]).toMatchObject({ terrain: "up" });
    expect(segments[5]!.gainM).toBeGreaterThan(30);
    expect(segments[5]!.effortFactor).toBeGreaterThan(1.15);
    expect(segments[6]).toMatchObject({ terrain: "down" });
    expect(segments[6]!.effortFactor).toBeLessThan(1);
    expect(segments[1]).toMatchObject({ terrain: "flat", effortFactor: 1 });
  });

  it("podbieg wolniej, zbieg szybciej, suma = cel; km 1 nie szybciej niż średnio", () => {
    const plan = pacingPlan({ distanceKm: 21.0975, targetS: 5400, segments, hrmax: 200 })!;
    expect(plan.byEffort).toBe(true);
    expect(plan.rows).toHaveLength(22);
    expect(plan.rows.at(-1)!.cumulativeS).toBe(5400);
    expect(plan.rows[5]!.paceSecPerKm).toBeGreaterThan(plan.paceSecPerKm + 30);
    expect(plan.rows[5]!.cue).toBe("effort");
    expect(plan.rows[6]!.paceSecPerKm).toBeLessThan(plan.paceSecPerKm);
    expect(plan.rows[6]!.cue).toBe("downhill");
    expect(plan.effortPaceSecPerKm).toBeLessThan(plan.paceSecPerKm);
    const sum = plan.rows.reduce((s, r) => s + r.paceSecPerKm * r.segmentKm, 0);
    expect(sum).toBeCloseTo(5400, 6);
  });

  it("km 1 z górki: limit = tempo średnie, zapas na resztę", () => {
    const downhillStart = scaleProfile(courseProfile(parseCourseGpx(syntheticCourseGpx(10, (km) => (km < 2 ? 140 - km * 20 : 100))))!, 10);
    const plan = pacingPlan({ distanceKm: 10, targetS: 2400, segments: courseSegments(downhillStart) })!;
    expect(plan.rows[0]!.paceSecPerKm).toBeCloseTo(240, 6);
    expect(plan.firstKmLimit).toBeCloseTo(240, 6);
    expect(plan.rows[1]!.paceSecPerKm).toBeLessThan(240);
    expect(plan.rows.at(-1)!.cumulativeS).toBe(2400);
  });

  it("bez odcinków albo z niezgodną liczbą — równe tempo jak dotąd", () => {
    const plan = pacingPlan({ distanceKm: 10, targetS: 2400, segments: segments.slice(0, 3) })!;
    expect(plan.byEffort).toBe(false);
    expect(new Set(plan.rows.map((r) => r.paceSecPerKm)).size).toBe(1);
  });

  it("prognoza liczy spadki trasy (punkt-punkt z górki szybszy)", () => {
    const basis = { distanceKm: 10, timeS: 2400 };
    const loop = racePrediction({ basis, distanceKm: 21.0975, elevationGainM: 100 })!;
    const downhill = racePrediction({ basis, distanceKm: 21.0975, elevationGainM: 100, elevationLossM: 200 })!;
    expect(loop.courseS).toBeGreaterThan(0);
    expect(downhill.courseS).toBeLessThan(0);
  });
});

describe("courseSegments: bad input", () => {
  const profile = { distanceM: 5000, points: [[0, 100], [5000, 120]], gainM: 20, lossM: 0, minEleM: 100, maxEleM: 120 } as Parameters<typeof courseSegments>[0];
  it("returns [] for zero, negative, NaN or infinite split/distance and for more than 1000 rows", () => {
    for (const split of [0, -1000, Number.NaN, Number.POSITIVE_INFINITY, 1]) expect(courseSegments(profile, split), String(split)).toEqual([]);
    expect(courseSegments({ ...profile, distanceM: Number.POSITIVE_INFINITY })).toEqual([]);
    expect(courseSegments({ ...profile, distanceM: Number.NaN })).toEqual([]);
    expect(courseSegments(profile)).toHaveLength(5);
  });
});
