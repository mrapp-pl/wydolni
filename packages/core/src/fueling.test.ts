import { describe, expect, it } from "vitest";
import { syntheticCourseGpx } from "./activity-fixtures";
import { courseProfile, courseSegments, parseCourseGpx, scaleProfile } from "./course";
import { DEFAULT_FUEL_PRODUCTS, FUELING_DEFAULTS, carbsTarget, defaultAidStations, fuelPlan, type FuelProduct } from "./fueling";
import { pacingPlan } from "./race-plan";

const gel25 = DEFAULT_FUEL_PRODUCTS.find((p) => p.id === "default-gel-25")!;
const gel40 = DEFAULT_FUEL_PRODUCTS.find((p) => p.id === "default-gel-40")!;
const gelCaf = DEFAULT_FUEL_PRODUCTS.find((p) => p.id === "default-gel-caffeine")!;
const drink = DEFAULT_FUEL_PRODUCTS.find((p) => p.id === "default-drink-500")!;

describe("carbsTarget", () => {
  it("< 60 min nic, 60–150 min 30–60 g/h, > 150 min 60–90 g/h", () => {
    expect(carbsTarget(50 * 60)).toEqual({ cls: "none", range: null, suggestedG: 0 });
    expect(carbsTarget(90 * 60)).toEqual({ cls: "mid", range: { min: 30, max: 60 }, suggestedG: 45 });
    expect(carbsTarget(200 * 60)).toEqual({ cls: "long", range: { min: 60, max: 90 }, suggestedG: 75 });
  });

  it("progi konfigurowalne", () => {
    const opts = { ...FUELING_DEFAULTS, noneUnderMin: 45 };
    expect(carbsTarget(50 * 60, opts).cls).toBe("mid");
  });
});

describe("defaultAidStations", () => {
  it("co 5 km bez mety", () => {
    expect(defaultAidStations(21.0975)).toEqual([5, 10, 15, 20]);
    expect(defaultAidStations(10)).toEqual([5]);
    expect(defaultAidStations(5)).toEqual([]);
  });
});

describe("defaultAidStations: bad input", () => {
  it("returns [] for zero, negative, NaN or infinite values and for more than 1000 stations", () => {
    expect(defaultAidStations(42, 0)).toEqual([]);
    expect(defaultAidStations(42, -5)).toEqual([]);
    expect(defaultAidStations(42, Number.NaN)).toEqual([]);
    expect(defaultAidStations(42, Number.POSITIVE_INFINITY)).toEqual([]);
    expect(defaultAidStations(Number.POSITIVE_INFINITY, 5)).toEqual([]);
    expect(defaultAidStations(10000, 1)).toEqual([]);
    expect(defaultAidStations(42.195).length).toBeGreaterThan(0);
  });
});

describe("fuelPlan", () => {
  it("10 km w 40 min: bez węglowodanów, bez płynów w planie", () => {
    const plan = fuelPlan({ expectedS: 2400, distanceKm: 10, products: [gel25] });
    expect(plan.cls).toBe("none");
    expect(plan.intakes).toEqual([]);
    expect(plan.fluidsMl).toBeNull();
  });

  it("HM 1:30, 60 g/h żelami 25 g: 4 żele między 20. min a 15 min przed metą, km z planu tempa", () => {
    const pacing = pacingPlan({ distanceKm: 21.0975, targetS: 5400 })!;
    const plan = fuelPlan({ expectedS: 5400, distanceKm: 21.0975, products: [gel25], carbsPerHourG: 60, pacing: pacing.rows, weightKg: 70 });
    expect(plan.cls).toBe("mid");
    expect(plan.intakes).toHaveLength(4); // 90 g celu → 4 × 25 g (3,6 sztuki)
    expect(plan.intakes[0]!.minute).toBeCloseTo(20, 0);
    expect(plan.intakes.at(-1)!.minute).toBeCloseTo(75, 0);
    expect(plan.intakes[0]!.km).toBeCloseTo(4.7, 1);
    expect(plan.totalCarbsG).toBe(100);
    expect(plan.plannedPerHourG).toBeCloseTo(66.7, 1);
    expect(plan.fluidsMl).toEqual({ min: 600, max: 1200 });
    expect(plan.sodiumMg).toEqual({ min: 450, max: 900 });
    expect(plan.warnings).toContain("sodiumLow");
    expect(plan.warnings).not.toContain("aboveRange");
  });

  it("cel powyżej zakresu → ostrzeżenie; powyżej 90 g/h → trening jelit", () => {
    expect(fuelPlan({ expectedS: 5400, distanceKm: 21.1, products: [gel40], carbsPerHourG: 85 }).warnings).toContain("aboveRange");
    expect(fuelPlan({ expectedS: 12000, distanceKm: 42.2, products: [gel40], carbsPerHourG: 100 }).warnings).toContain("gutTraining");
    expect(fuelPlan({ expectedS: 12000, distanceKm: 42.2, products: [gel40], carbsPerHourG: 30 }).warnings).toContain("belowRange");
  });

  it("rotacja produktów i kofeina od ~40% czasu w granicach 3 mg/kg i limitu", () => {
    const plan = fuelPlan({
      expectedS: 12600,
      distanceKm: 42.195,
      products: [gel25, drink, gelCaf],
      carbsPerHourG: 60,
      caffeine: true,
      weightKg: 60,
      caffeineBeforeMg: 100,
    });
    const ids = plan.intakes.map((x) => x.productId);
    expect(ids[0]).toBe(gel25.id);
    expect(ids[1]).toBe(drink.id);
    // 3 mg/kg × 60 kg = 180 mg łącznie, 100 mg z kawy → jeden żel z kofeiną (75 mg)
    expect(ids.filter((id) => id === gelCaf.id)).toHaveLength(1);
    const cafIndex = ids.indexOf(gelCaf.id);
    expect(plan.intakes[cafIndex]!.minute).toBeGreaterThanOrEqual(0.4 * 210);
    expect(plan.caffeine).toMatchObject({ beforeMg: 100, duringMg: 75, totalMg: 175, limitMg: 360, rangeMg: { min: 180, max: 360 } });
    expect(plan.warnings).not.toContain("caffeineOverLimit");
    // kawa 150 mg przy 70 kg (cel 210 mg): żel z kofeiną przybliża do celu (225 mg) — dokładamy
    const more = fuelPlan({ expectedS: 5600, distanceKm: 21.1, products: [gel25, gelCaf], carbsPerHourG: 60, caffeine: true, weightKg: 70, caffeineBeforeMg: 150 });
    expect(more.caffeine.totalMg).toBe(225);
  });

  it("kofeina ponad limit (kawa 400 mg) → ostrzeżenie, bez żeli z kofeiną", () => {
    const plan = fuelPlan({ expectedS: 6000, distanceKm: 21.1, products: [gel25, gelCaf], caffeine: true, weightKg: 50, caffeineBeforeMg: 400 });
    expect(plan.intakes.every((x) => x.caffeineMg === 0)).toBe(true);
    expect(plan.warnings).toEqual(expect.arrayContaining(["caffeineOverLimit", "caffeineSingleDose"]));
  });

  it("same żele z kofeiną przy wyłączonej kofeinie w trakcie → ostrzeżenie, bez kofeiny w planie", () => {
    const off = fuelPlan({ expectedS: 5350, distanceKm: 21.1, products: [gelCaf], weightKg: 70, carbsPerHourG: 60, caffeineBeforeMg: 100 });
    expect(off.intakes).toEqual([]);
    expect(off.caffeine.duringMg).toBe(0);
    expect(off.warnings).toContain("onlyCaffeinated");
    // z włączoną kofeiną te same żele są rozpisane (limit pilnuje osobne ostrzeżenie)
    const on = fuelPlan({ expectedS: 5350, distanceKm: 21.1, products: [gelCaf], weightKg: 70, carbsPerHourG: 60, caffeine: true });
    expect(on.intakes.length).toBeGreaterThan(0);
    expect(on.warnings).not.toContain("onlyCaffeinated");
  });

  it("brak produktów → ostrzeżenie i pusty plan", () => {
    const plan = fuelPlan({ expectedS: 6000, distanceKm: 21.1, products: [] });
    expect(plan.intakes).toEqual([]);
    expect(plan.warnings).toContain("noProducts");
  });

  it("na trasie: żel przy punkcie odżywczym i zsunięty ze stromego podbiegu", () => {
    // podbieg 6% na km 9–10
    const profile = scaleProfile(courseProfile(parseCourseGpx(syntheticCourseGpx(21.1, (km) => (km >= 9 && km < 10 ? 100 + (km - 9) * 60 : km >= 10 ? 160 : 100))))!, 21.0975);
    const pacing = pacingPlan({ distanceKm: 21.0975, targetS: 5400, segments: courseSegments(profile) })!;
    const custom: FuelProduct = { id: "mine", name: "Mój żel", kind: "gel", carbsG: 30, sodiumMg: 0, caffeineMg: 0 };
    const plan = fuelPlan({
      expectedS: 5400,
      distanceKm: 21.0975,
      products: [custom],
      carbsPerHourG: 60,
      pacing: pacing.rows,
      profile,
      aidStationsKm: [5, 10, 15, 20],
    });
    for (const x of plan.intakes) expect(x.gradePct!).toBeLessThan(4);
    expect(plan.intakes.some((x) => x.aidStationKm === 5 && x.km === 4.9)).toBe(true);
    // żaden punkt nie wypada na podbiegu km 9–10
    expect(plan.intakes.every((x) => x.km < 9 || x.km >= 10)).toBe(true);
  });

  it("zsunięcie ze stromego podbiegu bez punktów odżywczych (pierwszy żel ~km 4,6 wypada na podbiegu)", () => {
    const profile = scaleProfile(courseProfile(parseCourseGpx(syntheticCourseGpx(16, (km) => (km >= 4.2 && km < 5 ? 100 + (km - 4.2) * 60 : km >= 5 ? 148 : 100))))!, 16);
    const pacing = pacingPlan({ distanceKm: 16, targetS: 4200, segments: courseSegments(profile) })!;
    const plan = fuelPlan({ expectedS: 4200, distanceKm: 16, products: [gel25], carbsPerHourG: 45, pacing: pacing.rows, profile });
    expect(plan.intakes.some((x) => x.movedFromSteep)).toBe(true);
    for (const x of plan.intakes) expect(x.gradePct!).toBeLessThan(4);
  });
});
