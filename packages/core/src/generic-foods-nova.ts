// Grupa NOVA (stopień przetworzenia) dla produktów podstawowych z USDA. To klasyfikacja, nie dana z USDA, więc
// trzymamy ją tu, a nie w wygenerowanym pliku. Domyślnie 1 (nieprzetworzone: owoce, warzywa, strączki, zboża,
// mleko i jogurt naturalny, jajka, świeże mięso i ryby, orzechy, kawa, herbata); wyjątki poniżej.
// 2 = przetworzone składniki kulinarne (oleje, masło, cukier, miód), 3 = przetworzone (pieczywo, sery, konserwy,
// wędzone), 4 = ultraprzetworzone (wędliny typu parówki, słodycze, napoje słodzone, płatki śniadaniowe).

import { GENERIC_FOODS } from "./generic-foods";

export type NovaGroup = 1 | 2 | 3 | 4;

const EXCEPTIONS: Readonly<Record<string, NovaGroup>> = {
  // 2 — składniki kulinarne
  oliwa: 2,
  "olej-rzepakowy": 2,
  "olej-slonecznikowy": 2,
  maslo: 2,
  cukier: 2,
  miod: 2,
  "syrop-klonowy": 2,
  "smietanka-kremowka": 2,
  // 3 — przetworzone
  "zurawina-suszona": 3,
  "kapusta-kiszona": 3,
  "ogorek-konserwowy": 3,
  "kukurydza-konserwowa": 3,
  hummus: 3,
  tofu: 3,
  "chleb-pszenny": 3,
  "chleb-pelnoziarnisty": 3,
  "chleb-zytni": 3,
  "bulka-pszenna": 3,
  bagietka: 3,
  tortilla: 3,
  "wafle-ryzowe": 3,
  "pieczywo-chrupkie": 3,
  "serek-wiejski": 3,
  "ser-gouda": 3,
  "ser-edamski": 3,
  mozzarella: 3,
  parmezan: 3,
  feta: 3,
  cheddar: 3,
  brie: 3,
  camembert: 3,
  ricotta: 3,
  "losos-wedzony": 3,
  tunczyk: 3,
  sledz: 3,
  boczek: 3,
  szynka: 3,
  "maslo-orzechowe": 3,
  musztarda: 3,
  dzem: 3,
  "czekolada-gorzka": 3,
  piwo: 3,
  "wino-czerwone": 3,
  "napoj-sojowy": 3,
  "napoj-migdalowy": 3,
  // 4 — ultraprzetworzone
  "frytki-piekarnik": 4,
  "platki-kukurydziane": 4,
  granola: 4,
  croissant: 4,
  placki: 4,
  pizza: 4,
  "serek-smietankowy": 4,
  kielbasa: 4,
  parowki: 4,
  salami: 4,
  majonez: 4,
  ketchup: 4,
  "czekolada-mleczna": 4,
  "lody-waniliowe": 4,
  "ciastka-maslane": 4,
  chipsy: 4,
  cola: 4,
};

/** NOVA produktu podstawowego po kodzie (null = nie ma takiego produktu). */
export function genericNova(code: string): NovaGroup | null {
  if (!GENERIC_FOODS.some((g) => g.code === code)) return null;
  return EXCEPTIONS[code] ?? 1;
}

const BY_NAME = new Map(GENERIC_FOODS.map((g) => [g.name.toLowerCase(), g.code]));

/**
 * NOVA po nazwie produktu podstawowego — dla produktów zapisanych z bazy, zanim zapisywaliśmy grupę NOVA
 * (np. „Banan” wybrany w wyszukiwarce przed tą zmianą).
 */
export function genericNovaByName(name: string): NovaGroup | null {
  const code = BY_NAME.get(name.trim().toLowerCase());
  return code ? genericNova(code) : null;
}
