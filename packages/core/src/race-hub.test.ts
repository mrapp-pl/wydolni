import { describe, expect, it } from "vitest";
import { splits } from "./activity-analysis";
import { syntheticCourseGpx, syntheticSamples } from "./activity-fixtures";
import { courseProfile, parseCourseGpx } from "./course";
import { DEFAULT_FUEL_PRODUCTS } from "./fueling";
import { pacingPlan } from "./race-plan";
import { biggestLosses, matchRaceActivity, raceBlockStart, raceBlockSummary, raceCourse, racePredictionFor, raceStrategy, splitsVsPlan, type BlockDay } from "./race-hub";

describe("matchRaceActivity", () => {
  const acts = [
    { id: "warm", local_date: "2027-03-28", sport: "run", distance_m: 2500, duration_s: 900 },
    { id: "race", local_date: "2027-03-28", sport: "run", distance_m: 21350, duration_s: 5390 },
    { id: "ride", local_date: "2027-03-28", sport: "ride", distance_m: 21000, duration_s: 2400 },
    { id: "day-before", local_date: "2027-03-27", sport: "run", distance_m: 21100, duration_s: 6000 },
  ];

  it("wybiera bieg z dnia startu o dystansie najbliższym", () => {
    expect(matchRaceActivity(acts, "2027-03-28", 21.0975)?.id).toBe("race");
  });

  it("brak pasującej aktywności → null", () => {
    expect(matchRaceActivity(acts, "2027-03-28", 10)).toBeNull();
    expect(matchRaceActivity([], "2027-03-28", 21.1)).toBeNull();
  });
});

describe("splitsVsPlan", () => {
  it("porównuje km po km z planem i liczy stratę narastająco", () => {
    // 3 km po 4:00, potem 2 km po 4:20 (plan: równo 4:08 na 5 km = 20:40)
    const samples = syntheticSamples([
      { durationS: 720, speed: 1000 / 240, hr: [150, 165] },
      { durationS: 520, speed: 1000 / 260, hr: [165, 172] },
    ]);
    const rows = splitsVsPlan(splits(samples), pacingPlan({ distanceKm: 5, targetS: 1240 })!.rows);
    expect(rows).toHaveLength(5);
    expect(rows[0]!.km).toBe(1);
    expect(rows[0]!.deltaPace!).toBeCloseTo(-8, 0);
    expect(rows[4]!.deltaPace!).toBeCloseTo(12, 0);
    expect(rows[4]!.deltaCumulativeS!).toBeCloseTo(0, -1);
    expect(biggestLosses(rows).map((r) => r.km)).toEqual(expect.arrayContaining([4, 5]));
    expect(biggestLosses(rows).every((r) => r.km >= 4)).toBe(true);
  });

  it("bez planu — tylko wykonanie", () => {
    const rows = splitsVsPlan(splits(syntheticSamples([{ durationS: 600, speed: 3 }])), null);
    expect(rows[0]!.plannedPace).toBeNull();
    expect(rows[0]!.deltaCumulativeS).toBeNull();
  });
});

describe("raceBlockSummary", () => {
  const day = (d: string, status: BlockDay["status"], km: number, race: string | null = null): BlockDay => ({
    day: d,
    status,
    planned_distance_m: km * 1000,
    race_id: race,
  });
  const days = [
    day("2026-12-01", "done", 10),
    day("2027-01-05", "done", 12),
    day("2027-01-07", "skipped", 8),
    day("2027-01-10", "planned", 16),
    day("2027-01-12", "planned", 10),
    day("2027-01-14", "planned", 6),
    day("2027-01-17", "planned", 10, "race-1"),
  ];

  it("dni od poprzedniego startu do dnia przed startem, wykonanie i najbliższe dni", () => {
    const executed = [
      { date: "2026-12-01", distanceKm: 300 }, // przed poprzednim startem — inny blok
      { date: "2027-01-05", distanceKm: 12.04 },
      { date: "2027-01-08", distanceKm: 9 },
    ];
    const s = raceBlockSummary({ raceDate: "2027-01-17", today: "2027-01-09", days, previousRaceDate: "2026-12-20", executed })!;
    expect(s.from).toBe("2027-01-05");
    expect(s.to).toBe("2027-01-16");
    expect(s.days).toBe(5);
    expect(s.plannedKm).toBe(52);
    expect(s.pastDays).toBe(2);
    expect(s.doneDays).toBe(1);
    expect(s.executedKm).toBe(21);
    expect(s.weeks).toBe(2);
    expect(s.next.map((d) => d.day)).toEqual(["2027-01-10", "2027-01-12", "2027-01-14"]);
  });

  it("dzień planu z biegiem w dzienniku jest wykonany, choć nikt go nie odhaczył", () => {
    const s = raceBlockSummary({
      raceDate: "2027-01-17",
      today: "2027-01-13",
      days,
      previousRaceDate: "2026-12-20",
      executed: [{ date: "2027-01-10", distanceKm: 16 }],
    })!;
    expect(s.pastDays).toBe(4);
    expect(s.doneDays).toBe(2);
  });

  it("bez poprzedniego startu — 16 tygodni wstecz; bez planu → null", () => {
    expect(raceBlockSummary({ raceDate: "2027-01-17", today: "2027-01-09", days })!.from).toBe("2026-12-01");
    expect(raceBlockSummary({ raceDate: "2027-06-01", today: "2027-01-09", days: [] })).toBeNull();
  });

  it("blok dłuższy niż 16 tygodni (start za 20 tyg.): przyszłe dni z dziś, najbliższe treningi od dziś", () => {
    // HM 28.03.2027, dziś 3.11.2026, plan od poniedziałku 9.11 — 16 tyg. wstecz to dopiero 6.12
    const far = [day("2026-11-09", "planned", 8), day("2026-11-11", "planned", 7), day("2026-12-07", "planned", 9), day("2027-03-27", "planned", 3)];
    const s = raceBlockSummary({ raceDate: "2027-03-28", today: "2026-11-03", days: far })!;
    expect(s.from).toBe("2026-11-09");
    expect(s.days).toBe(4);
    expect(s.weeks).toBe(20);
    expect(s.next.map((d) => d.day)).toEqual(["2026-11-09", "2026-11-11", "2026-12-07"]);
    expect(raceBlockStart("2027-03-28", "2026-11-03")).toBe("2026-11-03");
    // przeszłość nadal ucięta do 16 tygodni
    expect(raceBlockStart("2027-01-17", "2027-01-09")).toBe("2026-09-27");
  });
});

describe("raceStrategy", () => {
  it("HM z trasą: prognoza z korektą profilu, plan tempa na wysiłek, fueling i plan dnia", () => {
    const profile = courseProfile(parseCourseGpx(syntheticCourseGpx(21.3, (km) => 100 + 15 * Math.sin((km / 3) * Math.PI))))!;
    const s = raceStrategy({
      distanceKm: 21.0975,
      basis: { distanceKm: 10, timeS: 2520 },
      coursePoints: profile.points,
      elevationGainM: 999, // ręczna wartość ignorowana, gdy jest profil
      hrmax: 190,
      startTime: "09:00",
      fuel: { productIds: ["default-gel-25", "nie-ma"], carbsPerHourG: 60 },
      products: DEFAULT_FUEL_PRODUCTS,
      weightKg: 70,
    });
    expect(s.profile!.distanceM).toBe(21098);
    expect(s.prediction!.courseS).toBeGreaterThan(0);
    expect(s.prediction!.courseS).toBeLessThan(120);
    expect(s.pacing!.byEffort).toBe(true);
    expect(s.pacing!.hrLimit).toEqual({ bpm: 176, untilKm: 10 });
    expect(s.aidStationsKm).toEqual([5, 10, 15, 20]);
    expect(s.products.map((p) => p.id)).toEqual(["default-gel-25"]);
    expect(s.fuel!.intakes.length).toBeGreaterThanOrEqual(3);
    expect(s.day!.at(-1)).toMatchObject({ kind: "start", time: "09:00" });
  });

  it("racePredictionFor: lista startów i cele liczą tę samą prognozę co „Mój start” (profil > ręczne przewyższenie)", () => {
    const profile = courseProfile(parseCourseGpx(syntheticCourseGpx(21.3, (km) => 100 + 15 * Math.sin((km / 3) * Math.PI))))!;
    const base = { distanceKm: 21.0975, basis: { distanceKm: 10, timeS: 2400 } };
    const hub = raceStrategy({ ...base, coursePoints: profile.points, elevationGainM: 400, products: [] });
    const list = racePredictionFor({ ...base, coursePoints: profile.points, elevationGainM: 400 })!;
    expect(list).toEqual(hub.prediction);
    expect(list.courseS).toBeGreaterThan(0);
    // ręczne 400 m (bez profilu) daje inną korektę — wcześniej lista startów liczyła właśnie tak
    expect(racePredictionFor({ ...base, elevationGainM: 400 })!.courseS).toBeGreaterThan(list.courseS);
    expect(racePredictionFor({ ...base, basis: null })).toBeNull();
  });

  it("bez profilu i prognozy: plan tempa z celu; po starcie przedział zapisany", () => {
    const goal = raceStrategy({ distanceKm: 10, basis: null, goalS: 2400, products: [] });
    expect(goal.prediction).toBeNull();
    expect(goal.pacing!.targetS).toBe(2400);
    expect(goal.day).toBeNull();
    const after = raceStrategy({ distanceKm: 10, basis: { distanceKm: 10, timeS: 2500 }, storedPrediction: { fast: 2300, slow: 2340 }, finished: true, products: [] });
    expect(after.range).toEqual({ fast: 2300, slow: 2340 });
  });
});

describe("raceCourse", () => {
  const points: [number, number][] = [
    [0, 100],
    [500, 120],
    [1000, 100],
  ];

  it("brak punktów (null, undefined, pusta lista) → null", () => {
    expect(raceCourse(null, 10)).toBeNull();
    expect(raceCourse(undefined, 10)).toBeNull();
    expect(raceCourse([], 10)).toBeNull();
  });

  it("uszkodzone dane z magazynu → null, bez wyjątku", () => {
    expect(raceCourse([[0, 100], ["x", 1]], 10)).toBeNull();
    expect(raceCourse([[0, 100], [0, 110]], 10)).toBeNull();
    expect(raceCourse([[0, 100]], 10)).toBeNull();
  });

  it("skaluje oś dystansu do oficjalnego dystansu i zachowuje przewyższenie", () => {
    const c = raceCourse(points, 2);
    expect(c?.distanceM).toBe(2000);
    expect(c?.points.map(([d]) => d)).toEqual([0, 1000, 2000]);
    expect(c?.gainM).toBe(20);
    expect(c?.lossM).toBe(20);
  });

  it("dystans oficjalny <= 0 zwraca profil bez skalowania", () => {
    expect(raceCourse(points, 0)?.distanceM).toBe(1000);
  });
});
