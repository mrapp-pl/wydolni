import { describe, expect, it } from "vitest";
import { defaultRatePct } from "./goals";
import { intrinsicSugarG } from "./meal-score";
import { scaleNutrients } from "./meals";

describe("defaultRatePct", () => {
  it("redukcja 0,5%, przyrost 0,25%, utrzymanie 0", () => {
    expect(defaultRatePct("lose")).toBe(0.5);
    expect(defaultRatePct("gain")).toBe(0.25);
    expect(defaultRatePct("maintain")).toBe(0);
  });
});

describe("scaleNutrients", () => {
  const base = { kcal: 200, proteinG: 10, carbsG: 30, fatG: 5 };

  it("skaluje wszystkie składniki", () => {
    expect(scaleNutrients(base, 2)).toEqual({ kcal: 400, proteinG: 20, carbsG: 60, fatG: 10 });
  });

  it("współczynnik 0 i ujemny dają zera", () => {
    const zero = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    expect(scaleNutrients(base, 0)).toEqual(zero);
    expect(scaleNutrients(base, -3)).toEqual(zero);
  });

  it("nie mutuje wejścia", () => {
    scaleNutrients(base, 5);
    expect(base).toEqual({ kcal: 200, proteinG: 10, carbsG: 30, fatG: 5 });
  });
});

describe("intrinsicSugarG", () => {
  it("liczy cukier nieprzetworzonej żywności z błonnikiem (owoc)", () => {
    expect(intrinsicSugarG([{ kcal: 90, sugarG: 18, fiberG: 3, proteinG: 1, novaGroup: 1 }])).toBe(18);
  });

  it("liczy cukier nieprzetworzonej żywności z dużą ilością białka (jogurt naturalny)", () => {
    expect(intrinsicSugarG([{ kcal: 100, sugarG: 6, fiberG: 0, proteinG: 10, novaGroup: 1 }])).toBe(6);
  });

  it("nie liczy soku (mało błonnika i białka) ani produktów przetworzonych", () => {
    expect(intrinsicSugarG([{ kcal: 90, sugarG: 20, fiberG: 0, proteinG: 0, novaGroup: 1 }])).toBe(0);
    expect(intrinsicSugarG([{ kcal: 300, sugarG: 30, fiberG: 5, proteinG: 20, novaGroup: 4 }])).toBe(0);
  });

  it("pomija brak cukru i pustą listę", () => {
    expect(intrinsicSugarG([])).toBe(0);
    expect(intrinsicSugarG([{ kcal: 100, fiberG: 5, novaGroup: 1 }])).toBe(0);
  });
});
