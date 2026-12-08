// Common Polish dishes as recipes built from the generic foods (USDA, CC0). Each dish lists ingredient codes and
// grams for one typical serving; code sums the nutrients through `recipeTotals` ("the model picks, code computes").
// Source and licence: the dish list and the gram weights are written by Wydolni from general culinary knowledge —
// no third-party nutrition table or recipe database was copied. Nutrient values come only from the generic foods
// (USDA FoodData Central, SR Legacy, public domain). Quantities are typical, not exact: a homemade dish varies a lot,
// so the UI should present them as estimates.

import { GENERIC_FOODS, genericFood, type GenericFood } from "./generic-foods";
import { recipePerServing, recipeTotals, type Nutrients, type RecipeIngredientInput } from "./meals";
import { round1 } from "./round";

export interface DishIngredient {
  /** `GenericFood.code` */
  food: string;
  /** grams in one serving, as eaten (cooked weight for cooked foods) */
  grams: number;
}

export interface PolishDish {
  /** stable identifier, prefixed with `danie-` so it never clashes with a generic food code */
  code: string;
  name: string;
  aliases?: readonly string[];
  /** what one serving is, e.g. "8 pierogi" */
  servingLabel: string;
  ingredients: readonly DishIngredient[];
  /** water absorbed or added while cooking (soups, dumplings); counts for the weight, not for the nutrients */
  waterG?: number;
}

const d = (code: string, name: string, servingLabel: string, ingredients: DishIngredient[], extra: { aliases?: string[]; waterG?: number } = {}): PolishDish => ({
  code: `danie-${code}`,
  name,
  servingLabel,
  ingredients,
  ...extra,
});
const i = (food: string, grams: number): DishIngredient => ({ food, grams });

export const POLISH_DISHES: readonly PolishDish[] = [
  d("pierogi-ruskie", "Pierogi ruskie", "8 pierogi", [i("maka-pszenna", 70), i("ziemniaki-gotowane", 110), i("serek-wiejski", 50), i("cebula", 20), i("olej-rzepakowy", 6), i("jajko", 8)], { waterG: 40, aliases: ["pierogi z serem i ziemniakami"] }),
  d("bigos", "Bigos", "talerz ok. 325 g", [i("kapusta-kiszona", 120), i("kapusta-biala", 50), i("kielbasa", 35), i("schab", 35), i("boczek", 10), i("cebula", 15)], { waterG: 60 }),
  d("kotlet-schabowy", "Kotlet schabowy", "1 kotlet", [i("schab", 110), i("jajko", 15), i("maka-pszenna", 8), i("bulka-pszenna", 20), i("olej-rzepakowy", 12)], { aliases: ["schabowy", "kotlet panierowany"] }),
  d("kotlet-mielony", "Kotlet mielony", "1 kotlet", [i("wieprzowina-mielona", 85), i("bulka-pszenna", 15), i("jajko", 8), i("cebula", 8), i("olej-rzepakowy", 6)], { aliases: ["mielony"] }),
  d("kotlet-drobiowy", "Kotlet z piersi kurczaka w panierce", "1 kotlet", [i("piers-kurczaka", 110), i("jajko", 15), i("maka-pszenna", 8), i("bulka-pszenna", 20), i("olej-rzepakowy", 12)], { aliases: ["kotlet drobiowy"] }),
  d("zupa-pomidorowa", "Zupa pomidorowa z ryżem", "miska 400 ml", [i("pomidor", 120), i("marchew-gotowana", 40), i("seler-naciowy", 15), i("ryz-bialy", 60), i("smietana", 15), i("maslo", 5)], { waterG: 150, aliases: ["pomidorowa"] }),
  d("rosol", "Rosół z makaronem", "miska 350 ml", [i("udo-kurczaka", 60), i("marchew-gotowana", 40), i("seler-naciowy", 15), i("makaron", 40)], { waterG: 200 }),
  d("barszcz-czerwony", "Barszcz czerwony z ziemniakami", "miska 330 ml", [i("buraki-gotowane", 100), i("marchew-gotowana", 30), i("ziemniaki-gotowane", 40), i("smietana", 10)], { waterG: 150, aliases: ["barszcz"] }),
  d("zupa-ogorkowa", "Zupa ogórkowa", "miska 400 ml", [i("ogorek-konserwowy", 60), i("ziemniaki-gotowane", 100), i("marchew-gotowana", 30), i("smietana", 15)], { waterG: 150, aliases: ["ogórkowa"] }),
  d("zurek", "Żurek z jajkiem i kiełbasą", "miska 400 ml", [i("kielbasa", 40), i("ziemniaki-gotowane", 80), i("jajko-na-twardo", 50), i("smietana", 15)], { waterG: 170, aliases: ["żurek"] }),
  d("placki-ziemniaczane", "Placki ziemniaczane", "3 placki", [i("ziemniaki-gotowane", 150), i("maka-pszenna", 15), i("jajko", 15), i("cebula", 10), i("olej-rzepakowy", 15)]),
  d("nalesniki-z-serem", "Naleśniki z serem", "2 naleśniki", [i("maka-pszenna", 50), i("mleko-2", 80), i("jajko", 25), i("olej-rzepakowy", 6), i("serek-wiejski", 80), i("cukier", 8)], { aliases: ["naleśniki z twarogiem"] }),
  d("nalesniki-z-dzemem", "Naleśniki z dżemem", "2 naleśniki", [i("maka-pszenna", 50), i("mleko-2", 80), i("jajko", 25), i("olej-rzepakowy", 8), i("dzem", 40)]),
  d("golabki", "Gołąbki w sosie pomidorowym", "2 gołąbki", [i("kapusta-biala", 120), i("wieprzowina-mielona", 70), i("ryz-bialy", 50), i("cebula", 10), i("pomidor", 60)], { aliases: ["gołąbki"] }),
  d("gulasz-wieprzowy", "Gulasz wieprzowy", "porcja 250 g", [i("schab", 120), i("cebula", 40), i("pomidor", 40), i("olej-rzepakowy", 8)], { waterG: 60 }),
  d("kopytka", "Kopytka", "porcja 250 g", [i("ziemniaki-gotowane", 180), i("maka-pszenna", 55), i("jajko", 15)]),
  d("leniwe", "Pierogi leniwe ze śmietaną", "porcja 220 g", [i("serek-wiejski", 120), i("maka-pszenna", 40), i("jajko", 25), i("cukier", 5), i("maslo", 10), i("smietana", 20)]),
  d("spaghetti-bolognese", "Spaghetti bolognese", "talerz 350 g", [i("makaron", 220), i("wolowina-mielona", 70), i("pomidor", 80), i("cebula", 15), i("olej-rzepakowy", 6), i("parmezan", 8)], { aliases: ["makaron z sosem mięsnym"] }),
  d("kanapka-z-szynka-i-serem", "Kanapka z szynką, serem i pomidorem", "2 kromki", [i("chleb-pszenny", 70), i("maslo", 6), i("szynka", 30), i("ser-edamski", 20), i("pomidor", 30)], { aliases: ["kanapki"] }),
  d("owsianka-na-mleku", "Owsianka na mleku z miodem", "miska 300 g", [i("platki-owsiane", 50), i("mleko-2", 200), i("miod", 10)]),
  d("surowka-z-marchewki", "Surówka z marchewki i jabłka", "porcja 170 g", [i("marchew", 130), i("jablko", 40), i("olej-rzepakowy", 6)]),
  d("leczo", "Leczo z kiełbasą", "porcja 300 g", [i("papryka-czerwona", 100), i("cukinia", 80), i("pomidor", 100), i("kielbasa", 50), i("cebula", 40), i("olej-rzepakowy", 8)]),
  d("fasolka-po-bretonsku", "Fasolka po bretońsku", "porcja 300 g", [i("fasola-biala", 180), i("kielbasa", 40), i("boczek", 15), i("pomidor", 50), i("cebula", 20), i("olej-rzepakowy", 4)]),
  d("dorsz-w-panierce", "Dorsz smażony w panierce", "1 porcja 180 g", [i("dorsz", 150), i("maka-pszenna", 10), i("jajko", 15), i("bulka-pszenna", 20), i("olej-rzepakowy", 15)], { aliases: ["ryba w panierce"] }),
  d("udko-z-ziemniakami", "Udko pieczone z ziemniakami", "talerz 360 g", [i("udo-kurczaka", 150), i("ziemniaki-pieczone", 200), i("olej-rzepakowy", 8)], { aliases: ["kurczak z ziemniakami"] }),
];

export interface DishServing extends Nutrients {
  /** weight of one serving including cooking water (g) */
  grams: number;
}

function inputs(dish: PolishDish): RecipeIngredientInput[] {
  return dish.ingredients.map((x) => ({ grams: x.grams, food: genericFood(x.food) }));
}

/** Nutrients and weight of one serving; ingredients that no longer resolve are ignored. */
export function dishServing(dish: PolishDish): DishServing {
  const totals = recipeTotals(inputs(dish));
  const per = recipePerServing(inputs(dish), 1);
  return { ...per, grams: round1(totals.grams + (dish.waterG ?? 0)) };
}

/**
 * The dish as a generic-food-shaped entry per 100 g, so the existing food search and `genericToFoodInput` work
 * unchanged. `pieceG` is the weight of one serving. `fdcId` 0 = no single USDA entry (derived from ingredients).
 */
export function dishAsFood(dish: PolishDish): GenericFood {
  const s = dishServing(dish);
  const per100 = (v: number) => round1((v / s.grams) * 100);
  return {
    code: dish.code,
    name: dish.name,
    aliases: dish.aliases,
    kcal: Math.round(per100(s.kcal)),
    proteinG: per100(s.proteinG),
    carbsG: per100(s.carbsG),
    fatG: per100(s.fatG),
    sugarG: null,
    fiberG: null,
    saltG: null,
    pieceG: Math.round(s.grams),
    fdcId: 0,
  };
}

export const DISH_FOODS: readonly GenericFood[] = POLISH_DISHES.map(dishAsFood);

/** Generic foods plus dishes — what the meal-log search should rank. */
export const SEARCHABLE_FOODS: readonly GenericFood[] = [...GENERIC_FOODS, ...DISH_FOODS];

export interface DishDetails {
  servingLabel: string;
  servingG: number;
  kcal: number;
  ingredients: { name: string; grams: number }[];
}

/** Serving label, weight, kcal and ingredient breakdown for a dish code (`danie-…`); null for anything else. */
export function dishDetails(code: string): DishDetails | null {
  const dish = POLISH_DISHES.find((x) => x.code === code);
  if (!dish) return null;
  const s = dishServing(dish);
  const ingredients = dish.ingredients.flatMap((x) => {
    const f = genericFood(x.food);
    return f ? [{ name: f.name, grams: x.grams }] : [];
  });
  return { servingLabel: dish.servingLabel, servingG: Math.round(s.grams), kcal: Math.round(s.kcal), ingredients };
}
