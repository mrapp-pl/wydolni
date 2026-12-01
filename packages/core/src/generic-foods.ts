// Produkty podstawowe (banan, jajko, ryż gotowany…) z wartościami na 100 g z USDA FoodData Central (SR Legacy,
// domena publiczna CC0). Uzupełniają własne produkty użytkownika i Open Food Facts, które mają głównie produkty
// w opakowaniach. Dane: generic-foods.data.ts (generowany skryptem z mapping.cjs — tam też wybór i polskie nazwy).

import { GENERIC_FOODS_DATA } from "./generic-foods.data";

export interface GenericFood {
  /** stały identyfikator (np. "banan") — nie zmieniaj istniejącego, bo odnoszą się do niego zapisane wybory */
  code: string;
  name: string;
  /** inne nazwy do wyszukiwania (np. „jajo”, „quinoa”) */
  aliases?: readonly string[];
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sugarG: number | null;
  fiberG: number | null;
  saltG: number | null;
  /** waga jednej sztuki / kromki według USDA (g) albo null */
  pieceG: number | null;
  /** identyfikator w USDA FoodData Central (źródło wartości) */
  fdcId: number;
}

export const GENERIC_FOODS: readonly GenericFood[] = GENERIC_FOODS_DATA;

export const GENERIC_FOODS_SOURCE = {
  name: "USDA FoodData Central (SR Legacy)",
  license: "CC0 1.0 — domena publiczna",
  url: "https://fdc.nal.usda.gov/",
} as const;

const byCode = new Map(GENERIC_FOODS.map((food) => [food.code, food]));

/** Produkt podstawowy po kodzie albo null (np. kod z nowszej wersji aplikacji). */
export function genericFood(code: string): GenericFood | null {
  return byCode.get(code) ?? null;
}
