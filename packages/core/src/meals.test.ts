import { describe, expect, it } from "vitest";
import { MIN_DAILY_KCAL, REST_DAY_MIN_CARBS_G } from "./nutrition";
import {
  ageFromBirthYear,
  amountToGrams,
  amountUnits,
  dayBalance,
  dayKindFromPlan,
  dayKindToNutrition,
  carbsTargetLabel,
  dayTarget,
  rescaleMealValues,
  isDeficitExemptKind,
  mealTotals,
  parseRecipeIngredients,
  recipePerServing,
  recipeTotals,
  dayExtrasTotals,
  extrasDisplayRows,
  scaleExtras,
  scaleFood,
  sumExtras,
  toMealValues,
} from "./meals";
import { dailyEnergy, MAX_DAILY_DEFICIT } from "./nutrition";

const oats = { kcal: 372, proteinG: 13.5, carbsG: 58.7, fatG: 7 };
const milk = { kcal: 47, proteinG: 3.3, carbsG: 4.8, fatG: 1.5 };
const body = { weightKg: 70, heightCm: 178, ageYears: 35, sex: "male" as const };

describe("scaleFood", () => {
  it("przelicza wartości na 100 g na gramaturę (0,1)", () => {
    expect(scaleFood(oats, 65)).toEqual({ kcal: 241.8, proteinG: 8.8, carbsG: 38.2, fatG: 4.6 });
  });

  it("brak makro = 0, ujemne i zerowe gramy = 0", () => {
    expect(scaleFood({ kcal: 100 }, 50)).toEqual({ kcal: 50, proteinG: 0, carbsG: 0, fatG: 0 });
    expect(scaleFood(oats, -10).kcal).toBe(0);
  });
});

describe("przepisy", () => {
  it("suma i porcja; brakujący produkt pomijany i liczony", () => {
    const ingredients = [
      { grams: 65, food: oats },
      { grams: 250, food: milk },
      { grams: 30, food: null },
    ];
    const total = recipeTotals(ingredients);
    expect(total).toMatchObject({ kcal: 359.3, grams: 315, missing: 1 });
    expect(recipePerServing(ingredients, 2).kcal).toBe(179.7);
    expect(recipePerServing(ingredients, 0).kcal).toBe(0);
  });

  it("parseRecipeIngredients odrzuca śmieci", () => {
    expect(parseRecipeIngredients([{ food_id: "a", grams: 10 }, { food_id: 1, grams: 2 }, null, { food_id: "b", grams: 0 }])).toEqual([
      { food_id: "a", grams: 10 },
    ]);
    expect(parseRecipeIngredients("x")).toEqual([]);
  });
});

describe("mealTotals", () => {
  it("sumuje migawki posiłków, null = 0", () => {
    const meals = [toMealValues(scaleFood(oats, 65)), { kcal: 120, protein_g: null, carbs_g: 30, fat_g: null }];
    expect(mealTotals(meals)).toEqual({ kcal: 361.8, proteinG: 8.8, carbsG: 68.2, fatG: 4.6 });
    expect(mealTotals([])).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
});

describe("typ dnia", () => {
  it("start = bez deficytu, węglowodany jak akcent", () => {
    expect(dayKindToNutrition("race")).toEqual({ dayType: "quality", raceWeek: true });
    expect(dayKindToNutrition("long")).toEqual({ dayType: "long", raceWeek: false });
  });

  it("dni bez deficytu: akcent, długi bieg i start", () => {
    expect((["rest", "easy", "quality", "long", "race"] as const).map(isDeficitExemptKind)).toEqual([false, false, true, true, true]);
  });

  it("z planu: jednostka z katalogu, start, dystans, intensywność", () => {
    expect(dayKindFromPlan([])).toBeNull();
    expect(dayKindFromPlan([{ unit_code: "E1" }])).toBe("easy");
    expect(dayKindFromPlan([{ unit_code: "P3" }])).toBe("quality");
    expect(dayKindFromPlan([{ title: "D1 wybieganie" }])).toBe("long");
    expect(dayKindFromPlan([{ planned_distance_m: 20000 }])).toBe("long");
    expect(dayKindFromPlan([{ intensity: "Q", planned_distance_m: 10000 }])).toBe("quality");
    expect(dayKindFromPlan([{ planned_distance_m: 8000 }])).toBe("easy");
    expect(dayKindFromPlan([{ race_id: "r1" }, { unit_code: "E1" }])).toBe("race");
  });

  it("pominięty trening nie liczy się; sam pominięty = wolne", () => {
    expect(dayKindFromPlan([{ unit_code: "P3", status: "skipped" }, { unit_code: "E1" }])).toBe("easy");
    expect(dayKindFromPlan([{ unit_code: "P3", status: "skipped" }])).toBe("rest");
  });
});

describe("dayTarget", () => {
  it("strength minutes raise the energy need; none or negative change nothing", () => {
    const without = dayTarget({ body, kind: "rest" });
    const withStrength = dayTarget({ body, kind: "rest", strengthMin: 60 });
    expect(withStrength.energy.strength).toBe(dailyEnergy(body, { strengthMin: 60 }).strength);
    expect(withStrength.energy.tdee - without.energy.tdee).toBeCloseTo(withStrength.energy.strength);
    expect(withStrength.energy.strength).toBeGreaterThan(0);
    expect(dayTarget({ body, kind: "rest", strengthMin: -10 }).energy.tdee).toBeCloseTo(without.energy.tdee);
  });

  it("easy z deficytem 300 kcal", () => {
    const r = dayTarget({ body, kind: "easy", steps: 8000, runKm: 8, deficitPerDay: 300 });
    const tdee = dailyEnergy(body, { steps: 8000, runs: [{ distanceKm: 8 }] }).tdee;
    expect(r.energy.tdee).toBeCloseTo(tdee);
    expect(r.kcal).toBeCloseTo(tdee - 300);
    expect(r.exempt).toBe(false);
    expect(r.macros.proteinG).toBeCloseTo(133);
  });

  it("day-type switch: training day shows a higher carbs range than rest day, same protein and fat", () => {
    const rest = dayTarget({ body, kind: "rest", runKm: 0 });
    const long = dayTarget({ body, kind: "long", runKm: 18 });
    expect(long.macros.carbsRangeG.min).toBeGreaterThan(rest.macros.carbsRangeG.min);
    expect(long.macros.proteinG).toBeCloseTo(rest.macros.proteinG);
    expect(long.macros.fatG).toBeCloseTo(rest.macros.fatG);
  });

  it("akcent i start: cel = TDEE mimo deficytu", () => {
    for (const kind of ["quality", "long", "race"] as const) {
      const r = dayTarget({ body, kind, runKm: 12, deficitPerDay: 400 });
      expect(r.deficit).toBe(0);
      expect(r.exempt).toBe(true);
    }
  });

  it("nadwyżka (cel „przytyć”) dolicza się do zapotrzebowania, także w dzień akcentu", () => {
    const easy = dayTarget({ body, kind: "easy", runKm: 8, surplusPerDay: 250 });
    expect(easy.kcal).toBeCloseTo(easy.energy.tdee + 250);
    expect(easy.surplus).toBeCloseTo(250);
    expect(easy.deficit).toBe(0);
    const quality = dayTarget({ body, kind: "quality", runKm: 12, surplusPerDay: 250 });
    expect(quality.kcal).toBeCloseTo(quality.energy.tdee + 250);
    // więcej kcal = więcej miejsca na węglowodany, nigdy mniej
    expect(easy.macros.carbsRangeG.min).toBeGreaterThanOrEqual(dayTarget({ body, kind: "easy", runKm: 8 }).macros.carbsRangeG.min);
  });

  it("deficyt ma pierwszeństwo przed nadwyżką; bez obu cel = zapotrzebowanie", () => {
    // dzień z ruchem — w dzień bez żadnej aktywności zapotrzebowanie = BMR i deficytu nie ma z czego zdjąć
    const both = dayTarget({ body, kind: "easy", steps: 8000, runKm: 8, deficitPerDay: 300, surplusPerDay: 250 });
    expect(both.surplus).toBe(0);
    expect(both.deficit).toBeCloseTo(300);
    const none = dayTarget({ body, kind: "rest" });
    expect(none.kcal).toBeCloseTo(none.energy.tdee);
    expect(none.surplus).toBe(0);
    expect(none.deficit).toBe(0);
  });

  it("deficyt nigdy większy niż 600 kcal", () => {
    const r = dayTarget({ body, kind: "easy", runKm: 10, steps: 12000, deficitPerDay: 1500 });
    expect(r.deficit).toBeLessThanOrEqual(MAX_DAILY_DEFICIT + 1e-9);
  });

  it("< 18 lat: bez redukcji", () => {
    const r = dayTarget({ body: { ...body, ageYears: 17 }, kind: "rest", deficitPerDay: 500 });
    expect(r.reductionAllowed).toBe(false);
    expect(r.deficit).toBe(0);
  });

  it("dzień treningowy: węglowodany mają pierwszeństwo przed deficytem", () => {
    const r = dayTarget({ body, kind: "easy", steps: 3000, runKm: 5, deficitPerDay: 600 });
    expect(r.carbsProtected).toBe(true);
    expect(r.carbsReduced).toBe(false);
    expect(r.macros.carbsShortfallG).toBeCloseTo(0);
    expect(r.deficit).toBeLessThan(600);
    // zakres węglowodanów dnia zostaje nietknięty
    expect(r.macros.carbsRangeG.max).toBeGreaterThan(r.macros.carbsRangeG.min);
  });

  it("dzień wolny: deficyt ma pierwszeństwo, cel węglowodanów to tyle, ile mieści się w kcal", () => {
    const r = dayTarget({ body, kind: "rest", steps: 8000, deficitPerDay: 400 });
    expect(r.carbsProtected).toBe(false);
    expect(r.carbsReduced).toBe(true);
    expect(r.deficit).toBeCloseTo(400);
    expect(r.kcal).toBeCloseTo(r.energy.tdee - 400);
    // białko i tłuszcz bez zmian, węglowodany jako reszta — makro sumuje się do celu kcal
    expect(r.macros.carbsRangeG.min).toBeCloseTo(r.macros.carbsRangeG.max);
    expect(4 * r.macros.proteinG + 9 * r.macros.fatG + 4 * r.macros.carbsRangeG.min).toBeCloseTo(r.kcal);
    expect(r.macros.carbsShortfallG).toBe(0);
  });

  it("dzień wolny: progi bezpieczeństwa zostają (najwyżej 600 kcal, nigdy poniżej BMR, < 18 lat bez deficytu)", () => {
    const big = dayTarget({ body, kind: "rest", steps: 12000, deficitPerDay: 1500 });
    expect(big.deficit).toBeLessThanOrEqual(MAX_DAILY_DEFICIT + 1e-9);
    const sedentary = dayTarget({ body, kind: "rest", steps: 0, deficitPerDay: 500 });
    expect(sedentary.kcal).toBeGreaterThanOrEqual(sedentary.energy.bmr - 1e-9);
    const minor = dayTarget({ body: { ...body, ageYears: 17 }, kind: "rest", steps: 8000, deficitPerDay: 400 });
    expect(minor.deficit).toBe(0);
    expect(minor.carbsReduced).toBe(false);
  });

  it("dzień wolny: nigdy mniej niż 130 g węglowodanów — gdy tyle się nie mieści, deficyt się zmniejsza", () => {
    // drobna, starsza osoba: przy pełnym deficycie na węglowodany zostawałoby mniej niż 130 g
    const small = { weightKg: 50, heightCm: 160, ageYears: 60, sex: "female" as const };
    const active = dayTarget({ body: small, kind: "rest", steps: 4000, deficitPerDay: 275 });
    expect(active.deficit).toBeGreaterThan(0);
    expect(active.deficit).toBeLessThan(275);
    expect(active.carbsProtected).toBe(true);
    expect(active.carbsReduced).toBe(true);
    expect(active.macros.carbsRangeG.min).toBeCloseTo(REST_DAY_MIN_CARBS_G);
    // mało ruchu: próg zdejmuje cały deficyt — dzień liczy się jak bez deficytu, ze zwykłym zakresem
    const sedentary = dayTarget({ body: small, kind: "rest", steps: 2000, deficitPerDay: 275 });
    expect(sedentary.deficit).toBe(0);
    expect(sedentary.kcal).toBeCloseTo(sedentary.energy.tdee);
    expect(sedentary.carbsProtected).toBe(true);
    expect(sedentary.carbsReduced).toBe(false);
  });

  it("nadwaga: białko i tłuszcz od masy przy BMI 25 — deficyt w dzień wolny ma z czego powstać", () => {
    // 110 kg / 175 cm: od całej masy białko i tłuszcz dawały 1727 kcal przy BMR 1758 i deficyt wynosił 27 kcal
    const heavy = { weightKg: 110, heightCm: 175, ageYears: 55, sex: "female" as const };
    const r = dayTarget({ body: heavy, kind: "rest", steps: 3000, deficitPerDay: 600 });
    expect(r.macros.referenceWeightKg).toBeCloseTo(76.5625);
    expect(r.macros.proteinG).toBeCloseTo(1.9 * 76.5625);
    expect(r.macros.fatG).toBeCloseTo(0.9 * 76.5625);
    // deficyt ogranicza już tylko próg BMR (zapotrzebowanie − BMR), nie makro
    expect(r.kcal).toBeCloseTo(r.energy.bmr);
    expect(r.deficit).toBeGreaterThan(500);
    expect(r.macros.carbsRangeG.min).toBeGreaterThanOrEqual(REST_DAY_MIN_CARBS_G);
    expect(4 * r.macros.proteinG + 9 * r.macros.fatG + 4 * r.macros.carbsRangeG.min).toBeCloseTo(r.kcal);
  });

  it("nadwaga: minimum węglowodanów w dzień biegu od masy przy BMI 25 — deficyt nie znika", () => {
    // 95 kg / 178 cm (BMI 30): od całej masy minimum 4 g/kg = 380 g zdejmowało deficyt do ok. 370 kcal
    const heavy = { weightKg: 95, heightCm: 178, ageYears: 40, sex: "male" as const };
    const reference = 25 * 1.78 ** 2;
    const easy = dayTarget({ body: heavy, kind: "easy", steps: 8000, runKm: 6, deficitPerDay: 600 });
    expect(easy.macros.referenceWeightKg).toBeCloseTo(reference);
    expect(easy.macros.carbsRangeG.min).toBeCloseTo(4 * reference);
    expect(easy.deficit).toBeCloseTo(600);
    expect(easy.carbsProtected).toBe(false);
    // ochrona węglowodanów w dzień treningowy zostaje — działa od niższego minimum
    const little = dayTarget({ body: heavy, kind: "easy", steps: 3000, runKm: 4, deficitPerDay: 600 });
    expect(little.carbsProtected).toBe(true);
    expect(little.macros.carbsShortfallG).toBeCloseTo(0);
    expect(little.kcal).toBeCloseTo(little.macros.minKcalForCarbs);
    expect(little.deficit).toBeGreaterThan(150);
    expect(little.deficit).toBeLessThan(600);
    // koszt biegu i zapotrzebowanie dalej od rzeczywistej masy
    expect(easy.energy.run).toBeCloseTo(0.9 * 95 * 6);
    // BMI do 25: bez zmian — minimum od masy ciała
    const lean = dayTarget({ body, kind: "easy", steps: 8000, runKm: 6, deficitPerDay: 300 });
    expect(lean.macros.carbsRangeG.min).toBeCloseTo(4 * body.weightKg);
  });

  it("próg bezwzględny: cel nie schodzi poniżej 1500 kcal (mężczyzna) i 1200 kcal (kobieta)", () => {
    // drobny, starszy mężczyzna: BMR ok. 1236 kcal — sam próg BMR pozwalał zejść do 1331 kcal
    const man = { weightKg: 55, heightCm: 165, ageYears: 70, sex: "male" as const };
    const m = dayTarget({ body: man, kind: "rest", steps: 9000, deficitPerDay: 400 });
    expect(m.energy.bmr).toBeLessThan(MIN_DAILY_KCAL.male);
    expect(m.kcal).toBeCloseTo(MIN_DAILY_KCAL.male);
    expect(m.deficit).toBeGreaterThan(0);
    expect(m.deficit).toBeLessThan(400);
    expect(m.kcalFloor).toBe(MIN_DAILY_KCAL.male);

    const woman = { weightKg: 42, heightCm: 158, ageYears: 30, sex: "female" as const };
    const w = dayTarget({ body: woman, kind: "rest", steps: 10000, deficitPerDay: 400 });
    expect(w.kcal).toBeCloseTo(MIN_DAILY_KCAL.female);
    expect(w.kcalFloor).toBe(MIN_DAILY_KCAL.female);

    // zapotrzebowanie poniżej progu: bez deficytu, ale celu nie podnosimy ponad zapotrzebowanie
    const tiny = { weightKg: 40, heightCm: 150, ageYears: 70, sex: "female" as const };
    const t = dayTarget({ body: tiny, kind: "rest", steps: 6000, deficitPerDay: 300 });
    expect(t.energy.tdee).toBeLessThan(MIN_DAILY_KCAL.female);
    expect(t.kcal).toBeCloseTo(t.energy.tdee);
    expect(t.deficit).toBe(0);
    expect(t.kcalFloor).toBe(MIN_DAILY_KCAL.female);
  });

  it("próg bezwzględny nie zmienia nic, gdy BMR jest wyższy, i nie zgłasza się przy pełnym deficycie", () => {
    const r = dayTarget({ body, kind: "rest", steps: 8000, deficitPerDay: 300 });
    expect(r.energy.bmr).toBeGreaterThan(MIN_DAILY_KCAL.male);
    expect(r.deficit).toBeCloseTo(300);
    expect(r.kcalFloor).toBeNull();
    // BMR jako podłoga też się zgłasza (bez ruchu zapotrzebowanie jest blisko BMR)
    const sedentary = dayTarget({ body, kind: "rest", steps: 0, deficitPerDay: 500 });
    expect(sedentary.kcal).toBeGreaterThanOrEqual(sedentary.energy.bmr - 1e-9);
    expect(sedentary.deficit).toBeLessThan(500);
  });

  it("dzień wolny bez deficytu: zwykły zakres węglowodanów", () => {
    const r = dayTarget({ body, kind: "rest", steps: 8000 });
    expect(r.carbsReduced).toBe(false);
    expect(r.macros.carbsRangeG.max).toBeGreaterThan(r.macros.carbsRangeG.min);
  });

  it("carbsTargetLabel: zakres albo jedna liczba", () => {
    const whole = (g: number) => String(Math.round(g));
    expect(carbsTargetLabel({ min: 313.2, max: 391.5 }, whole)).toBe("313–392");
    expect(carbsTargetLabel({ min: 127.3, max: 127.3 }, whole)).toBe("127");
  });

  it("kcal z zegarka mają pierwszeństwo", () => {
    expect(dayTarget({ body, kind: "easy", runKm: 10, runDeviceKcal: 500 }).energy.run).toBe(500);
  });
});

describe("pozostałe", () => {
  it("ageFromBirthYear ostrożnie (urodziny jeszcze nie minęły)", () => {
    expect(ageFromBirthYear(2008, "2026-11-02")).toBe(17);
    expect(ageFromBirthYear(1990, "2026-01-01")).toBe(35);
  });

  it("dayBalance", () => {
    expect(dayBalance(2500, 1000)).toEqual({ remaining: 1500, ratio: 0.4, status: "under" });
    expect(dayBalance(2500, 2550).status).toBe("onTarget");
    expect(dayBalance(2500, 2700).status).toBe("over");
    expect(dayBalance(0, 100).ratio).toBe(0);
    // the screen shows 2634 and 2072, so what is left must be 562
    expect(dayBalance(2634.4, 2071.6).remaining).toBe(562);
  });
});

describe("ilość w g, porcjach i sztukach", () => {
  const egg = { servingG: null, pieceG: 60 };
  it("jednostki tylko te, których gramaturę zna produkt", () => {
    expect(amountUnits(egg)).toEqual(["g", "piece"]);
    expect(amountUnits({ servingG: 40, pieceG: 0 })).toEqual(["g", "serving"]);
    expect(amountUnits({})).toEqual(["g"]);
  });
  it("przelicza na gramy; brak gramatury = null", () => {
    expect(amountToGrams(2, "piece", egg)).toBe(120);
    expect(amountToGrams(1.5, "serving", { servingG: 40 })).toBe(60);
    expect(amountToGrams(1, "serving", egg)).toBeNull();
    expect(amountToGrams(125.04, "g", egg)).toBe(125);
  });
});

describe("cukry, błonnik i sód", () => {
  it("sól → sód (1 g soli = 400 mg), brak na etykiecie zostaje null", () => {
    expect(scaleExtras({ sugarG: 1.1, fiberG: 10, saltG: 0.5 }, 50)).toEqual({ sugarG: 0.6, fiberG: 5, sodiumMg: 100 });
    expect(scaleExtras({ sugarG: null }, 50)).toEqual({ sugarG: null, fiberG: null, sodiumMg: null });
  });
  it("suma: null tylko gdy nikt nie zna wartości", () => {
    expect(
      sumExtras([
        { sugarG: 1, fiberG: null, sodiumMg: 100 },
        { sugarG: 2.5, fiberG: null, sodiumMg: null },
      ]),
    ).toEqual({ sugarG: 3.5, fiberG: null, sodiumMg: 100 });
  });
});

describe("rescaleMealValues", () => {
  const meal = { kcal: 400, protein_g: 20, carbs_g: 50, fat_g: 10.5 };
  it("scales all macros by the servings ratio", () => {
    expect(rescaleMealValues(meal, 1, 2)).toEqual({ kcal: 800, protein_g: 40, carbs_g: 100, fat_g: 21 });
    expect(rescaleMealValues(meal, 2, 1)).toEqual({ kcal: 200, protein_g: 10, carbs_g: 25, fat_g: 5.3 });
  });
  it("keeps null macros null and extra fields untouched", () => {
    expect(rescaleMealValues({ ...meal, protein_g: null, name: "x" }, 1, 1.5)).toEqual({ kcal: 600, protein_g: null, carbs_g: 75, fat_g: 15.8, name: "x" });
  });
  it("returns values unchanged for unusable servings", () => {
    expect(rescaleMealValues(meal, null, 2)).toBe(meal);
    expect(rescaleMealValues(meal, 0, 2)).toBe(meal);
    expect(rescaleMealValues(meal, 1, 0)).toBe(meal);
  });
});

describe("dayExtrasTotals", () => {
  it("sums only meals that know the value and reports coverage", () => {
    const totals = dayExtrasTotals([
      { sugar_g: 10.25, fiber_g: 4, sodium_mg: 300 },
      { sugar_g: null, fiber_g: 2.5, sodium_mg: null },
      { sugar_g: 5, fiber_g: null },
    ]);
    expect(totals.sugarG).toEqual({ value: 15.3, covered: 2 });
    expect(totals.fiberG).toEqual({ value: 6.5, covered: 2 });
    expect(totals.sodiumMg).toEqual({ value: 300, covered: 1 });
    expect(totals.meals).toBe(3);
  });

  it("keeps a real zero but returns null when no meal has data", () => {
    const totals = dayExtrasTotals([{ sugar_g: 0 }, {}]);
    expect(totals.sugarG).toEqual({ value: 0, covered: 1 });
    expect(totals.fiberG).toEqual({ value: null, covered: 0 });
  });

  it("ignores negative values and handles an empty day", () => {
    expect(dayExtrasTotals([{ fiber_g: -3 }]).fiberG).toEqual({ value: null, covered: 0 });
    expect(dayExtrasTotals([])).toEqual({
      sugarG: { value: null, covered: 0 },
      fiberG: { value: null, covered: 0 },
      sodiumMg: { value: null, covered: 0 },
      meals: 0,
    });
  });
});

describe("extrasDisplayRows", () => {
  it("lists fibre, sugar, sodium and flags partial coverage", () => {
    const rows = extrasDisplayRows(dayExtrasTotals([{ fiber_g: 5, sugar_g: 10, sodium_mg: 400 }, { fiber_g: null, sugar_g: 2, sodium_mg: null }]));
    expect(rows.map((r) => r.key)).toEqual(["fiber", "sugar", "sodium"]);
    expect(rows.map((r) => r.value)).toEqual([5, 12, 400]);
    expect(rows.map((r) => r.partial)).toEqual([true, false, true]);
  });

  it("keeps a missing value as null (not zero) and is not partial", () => {
    const rows = extrasDisplayRows(dayExtrasTotals([{ fiber_g: 3 }]));
    expect(rows.find((r) => r.key === "sodium")).toMatchObject({ value: null, covered: 0, partial: false });
  });

  it("returns nothing for an empty day or when no meal has any value", () => {
    expect(extrasDisplayRows(dayExtrasTotals([]))).toEqual([]);
    expect(extrasDisplayRows(dayExtrasTotals([{}, {}]))).toEqual([]);
  });
});
