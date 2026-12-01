// Katalog jednostek treningowych (kody do pola `unit`). Dane odpersonalizowane:
// bez temp, tętna i dat — tempo każdej jednostki liczy unitPaces() z T10K profilu,
// a tętno — strefy z zones.ts wg skrótu intensywności.

import { type PaceRange, type PaceZone, zonePace } from "./paces";
import { clipAtWord } from "./text";

/** E easy, P próg, V VO₂max, S tempo specyficzne, K krótkie odcinki, D długie, G podbiegi. */
export type UnitCategory = "E" | "P" | "V" | "S" | "K" | "D" | "G";

/** B baza, B+ baza z akcentami, S blok specyficzny, T taper, R regeneracja. */
export type Phase = "B" | "B+" | "S" | "T" | "R";

/** A początkujący, B średniozaawansowany, C zaawansowany. */
export type Level = "A" | "B" | "C";

export const ALL_PHASES: readonly Phase[] = ["B", "B+", "S", "T", "R"];
export const LEVELS: readonly Level[] = ["A", "B", "C"];

export interface CategoryInfo {
  name: string;
  guidance: string;
}

export const UNIT_CATEGORIES: Record<UnitCategory, CategoryInfo> = {
  E: { name: "Easy", guidance: "75–80% objętości tygodnia; tempo wg tętna, w upale zwalniamy zamiast podnosić tętno." },
  P: {
    name: "Próg",
    guidance: "Najważniejsza kategoria; ostatni odcinek bez walki. Przerwa w truchcie. Rotacja: P1–P4 baza, P5–P7 B+, P8 i P10 co 2–3 tygodnie.",
  },
  V: {
    name: "VO₂max",
    guidance: "Czas przy 95–100% VO₂max, przerwa pełna, maks. 1× w tygodniu, 12–20 min w strefie. Ostatni odcinek maks. 3–4 s/km szybciej od pierwszego.",
  },
  S: {
    name: "Tempo specyficzne",
    guidance: "Maks. 4–5 sesji na blok 8–10 tygodni; odcinki wydłużane stopniowo (1 → 1,5 → 2 → 3 km); przerwa w miejscu.",
  },
  K: { name: "Krótkie odcinki i neuromotoryka", guidance: "Szybko, ale bez sprintu." },
  D: {
    name: "Długie",
    guidance: "Ok. 30% objętości tygodnia. Długość wg fazy: baza 18–22 km, blok półmaratonu do 26 km, blok 10 km maks. 18 km.",
  },
  G: {
    name: "Podbiegi i siła biegowa",
    guidance: "1× w tygodniu przez cały rok, nie po ciężkiej siłowni. Nachylenie 4–6% (G7: 8–12%). Zakładka = G4 + odcinki w tempie startowym w jednej sesji.",
  },
};

export interface CatalogUnit {
  code: string;
  name: string;
  category: UnitCategory;
  /** skrót intensywności, np. "E + R", "Q", "T10K" */
  intensity: string;
  /** strefy temp używane w jednostce (do unitPaces) */
  paceZones: PaceZone[];
  phases: Phase[];
  levels: Level[];
  /** liczy się jako akcent tygodnia */
  quality: boolean;
  /** długi bieg tygodnia */
  long: boolean;
  /** długi z wstawką intensywności — liczy się do obciążenia tygodnia */
  insert: boolean;
  /** przerwa między odcinkami */
  recovery?: string;
  description: string;
}

const range = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`);

/** Jednostki, których dany poziom unika. */
export const LEVEL_AVOID: Record<Level, ReadonlySet<string>> = {
  A: new Set([...range("V", 1, 10), ...range("S", 1, 10), ...range("K", 5, 8), ...range("D", 3, 10)]),
  B: new Set([...range("S", 3, 9), "V10", ...range("D", 5, 7), "D10"]),
  C: new Set(),
};

type UnitInput = Omit<CatalogUnit, "levels" | "quality" | "long" | "insert"> &
  Partial<Pick<CatalogUnit, "quality" | "long" | "insert">>;

function unit(input: UnitInput): CatalogUnit {
  const qualityByCategory = input.category === "P" || input.category === "V" || input.category === "S";
  return {
    ...input,
    levels: LEVELS.filter((level) => !LEVEL_AVOID[level].has(input.code)),
    quality: input.quality ?? qualityByCategory,
    long: input.long ?? input.category === "D",
    insert: input.insert ?? false,
  };
}

const ALL = [...ALL_PHASES];

export const CATALOG: readonly CatalogUnit[] = [
  // Easy
  unit({ code: "E1", name: "Easy 8–10 km", category: "E", intensity: "E", paceZones: ["E"], phases: ALL, description: "Spokojny bieg w dolnej części strefy easy; dobry dzień po akcencie." }),
  unit({ code: "E2", name: "Easy 12 km", category: "E", intensity: "E", paceZones: ["E"], phases: ["B", "B+"], description: "Spokojny bieg w strefie easy." }),
  unit({ code: "E3", name: "Easy 14–16 km", category: "E", intensity: "E", paceZones: ["E"], phases: ["B"], description: "Dłuższy spokojny bieg w fazie bazy." }),
  unit({ code: "E4", name: "Trucht regeneracyjny 6–8 km", category: "E", intensity: "E (wolny koniec)", paceZones: ["E"], phases: ["R", "T"], description: "Bardzo spokojny trucht, wolniej niż zwykły easy." }),
  unit({ code: "E5", name: "Easy + 6×100 m rytmy", category: "E", intensity: "E + R", paceZones: ["E", "R"], phases: ALL, description: "Bieg easy zakończony rytmami 100 m swobodnie szybko." }),
  unit({ code: "E6", name: "Easy + 8×20\"/40\"", category: "E", intensity: "E + R", paceZones: ["E", "R"], phases: ["B", "B+"], description: "Bieg easy z ośmioma przyspieszeniami 20 s co minutę." }),
  unit({ code: "E7", name: "Easy w terenie", category: "E", intensity: "E wg tętna", paceZones: ["E"], phases: ["B"], description: "Easy w lesie lub terenie; prowadzi tętno, nie tempo." }),
  unit({ code: "E8", name: "Easy progresywny 12 km", category: "E", intensity: "E → Z2", paceZones: ["E", "Z2"], phases: ["B", "B+"], description: "Narastająco od easy do drugiego zakresu. Końcówka to już akcent — nie planuj dzień przed akcentem." }),
  unit({ code: "E9", name: "Easy na czczo 8–10 km", category: "E", intensity: "E", paceZones: ["E"], phases: ["B"], description: "Krótki easy przed śniadaniem, w dolnej części strefy." }),
  unit({ code: "E10", name: "Double easy 2×6–8 km", category: "E", intensity: "E", paceZones: ["E"], phases: ["B"], description: "Dwa krótkie biegi easy jednego dnia." }),

  // Próg
  unit({ code: "P1", name: "20–25 min ciągiem", category: "P", intensity: "Q", paceZones: ["Q"], phases: ["B", "B+"], description: "Ciągły bieg progowy; punkt odniesienia formy." }),
  unit({ code: "P2", name: "2×15 min", category: "P", intensity: "Q", paceZones: ["Q"], phases: ["B", "B+"], recovery: "3' trucht", description: "Dwa bloki progowe." }),
  unit({ code: "P3", name: "8×1 km", category: "P", intensity: "Q", paceZones: ["Q"], phases: ["B"], recovery: "60–90\" trucht", description: "Odcinki kilometrowe w tempie progowym." }),
  unit({ code: "P4", name: "5×2 km", category: "P", intensity: "Q", paceZones: ["Q"], phases: ["B", "B+"], recovery: "90\" trucht", description: "Odcinki dwukilometrowe w tempie progowym." }),
  unit({ code: "P5", name: "6×1,5 km", category: "P", intensity: "Q", paceZones: ["Q"], phases: ["B+"], recovery: "90\" trucht", description: "Most do tempa specyficznego." }),
  unit({ code: "P6", name: "4×2 km", category: "P", intensity: "Q", paceZones: ["Q"], phases: ["B+", "S"], recovery: "90\" trucht", description: "Odcinki dwukilometrowe w tempie progowym." }),
  unit({ code: "P7", name: "3×3 km", category: "P", intensity: "Q", paceZones: ["Q"], phases: ["B+", "S"], recovery: "2–3' trucht", description: "Długie odcinki progowe." }),
  unit({ code: "P8", name: "Drugi zakres 10–14 km", category: "P", intensity: "Z2", paceZones: ["Z2"], phases: ["B"], description: "Ciągły bieg w drugim zakresie jako konkretnej strefie." }),
  unit({ code: "P9", name: "6×(1 km próg / 1 km luz) ciągiem", category: "P", intensity: "Q / L", paceZones: ["Q", "L"], phases: ["B+", "S"], description: "Najcięższa jednostka progowa; maks. 1× na 3 tygodnie." }),
  unit({ code: "P10", name: "Szybsze rozbieganie 60 min", category: "P", intensity: "Z2 (pod LT1)", paceZones: ["Z2"], phases: ["B"], quality: false, description: "Rozbieganie w górnej części tlenowej, tuż pod pierwszym progiem." }),

  // VO₂max
  unit({ code: "V1", name: "5×1000 m", category: "V", intensity: "I", paceZones: ["I"], phases: ["B+", "S"], recovery: "2:30–3:00", description: "Klasyczne odcinki kilometrowe w strefie VO₂max." }),
  unit({ code: "V2", name: "6×800 m", category: "V", intensity: "I", paceZones: ["I"], phases: ["B+", "S"], recovery: "2:00–2:30", description: "Odcinki 800 m w strefie VO₂max." }),
  unit({ code: "V3", name: "6×3'", category: "V", intensity: "I", paceZones: ["I"], phases: ["B+", "S"], recovery: "2–3'", description: "Odcinki na czas w strefie VO₂max." }),
  unit({ code: "V4", name: "4×5'", category: "V", intensity: "T5K", paceZones: ["T5K"], phases: ["B+"], recovery: "3'", description: "Dłuższe odcinki, wolniej — w tempie 5 km." }),
  unit({ code: "V5", name: "4×1200 m", category: "V", intensity: "I", paceZones: ["I"], phases: ["B+", "S"], recovery: "3'", description: "Odcinki 1200 m w strefie VO₂max." }),
  unit({ code: "V6", name: "20×30\"/30\" (Billat)", category: "V", intensity: "I", paceZones: ["I"], phases: ["B", "B+"], description: "Krótkie zmiany 30 s szybko / 30 s wolno." }),
  unit({ code: "V7", name: "10×400 m", category: "V", intensity: "I", paceZones: ["I"], phases: ["B", "B+"], recovery: "200 m trucht", description: "Krótkie odcinki w strefie VO₂max." }),
  unit({ code: "V8", name: "Piramida 1-2-3-4-3-2-1'", category: "V", intensity: "I", paceZones: ["I"], phases: ["B+"], recovery: "przerwa = czas odcinka", description: "Piramida odcinków na czas." }),
  unit({ code: "V9", name: "Fartlek 1-2-3-2-1'", category: "V", intensity: "I", paceZones: ["I"], phases: ["B", "B+"], description: "Fartlek na czas (Hudson)." }),
  unit({ code: "V10", name: "3×(4×400 m)", category: "V", intensity: "I", paceZones: ["I"], phases: ["S"], recovery: "60\", 3' między blokami", description: "Trzy bloki odcinków 400 m." }),

  // Tempo specyficzne
  unit({ code: "S1", name: "10×1 km @T10K", category: "S", intensity: "T10K", paceZones: ["T10K"], phases: ["S"], recovery: "90\" w miejscu", description: "Tydzień 1–3 bloku." }),
  unit({ code: "S2", name: "6×1,5 km @T10K", category: "S", intensity: "T10K", paceZones: ["T10K"], phases: ["S"], recovery: "2' w miejscu", description: "Tydzień 3–5 bloku." }),
  unit({ code: "S3", name: "5×2 km @T10K", category: "S", intensity: "T10K", paceZones: ["T10K"], phases: ["S"], recovery: "3' w miejscu", description: "Tydzień 5–7 bloku." }),
  unit({ code: "S4", name: "3×3 km @T10K", category: "S", intensity: "T10K", paceZones: ["T10K"], phases: ["S"], recovery: "3' w miejscu", description: "2–3 tygodnie przed startem." }),
  unit({ code: "S5", name: "4×2 km @T10K", category: "S", intensity: "T10K", paceZones: ["T10K"], phases: ["S"], recovery: "90\" w miejscu", description: "Tydzień 4–6 bloku." }),
  unit({ code: "S6", name: "5×3 km @THM", category: "S", intensity: "THM", paceZones: ["THM"], phases: ["S"], recovery: "2' w miejscu", description: "Tydzień 1–3 bloku półmaratońskiego." }),
  unit({ code: "S7", name: "4×4 km @THM", category: "S", intensity: "THM", paceZones: ["THM"], phases: ["S"], recovery: "2' w miejscu", description: "Tydzień 3–5 bloku półmaratońskiego." }),
  unit({ code: "S8", name: "3×5 km @THM", category: "S", intensity: "THM", paceZones: ["THM"], phases: ["S"], recovery: "3' w miejscu", description: "Tydzień 5–7 bloku półmaratońskiego." }),
  unit({ code: "S9", name: "2×6 km @THM", category: "S", intensity: "THM", paceZones: ["THM"], phases: ["S"], recovery: "3' w miejscu", description: "Tydzień 6–8 bloku półmaratońskiego." }),
  unit({ code: "S10", name: "5×1 km @T5K", category: "S", intensity: "T5K", paceZones: ["T5K"], phases: ["S"], recovery: "2–3'", description: "Tydzień 4–7 bloku pod 5 km." }),

  // Krótkie odcinki
  unit({ code: "K1", name: "6–8×100 m", category: "K", intensity: "swobodnie", paceZones: ["R"], phases: ALL, recovery: "100 m marsz", description: "Swobodne przebieżki." }),
  unit({ code: "K2", name: "10×20\"/40\"", category: "K", intensity: "R", paceZones: ["R"], phases: ALL, description: "Krótkie przyspieszenia." }),
  unit({ code: "K3", name: "10–12×200 m", category: "K", intensity: "R", paceZones: ["R"], phases: ["B", "B+"], recovery: "200 m trucht", quality: true, description: "Odcinki 200 m w rytmie." }),
  unit({ code: "K4", name: "20×200 m", category: "K", intensity: "R", paceZones: ["R"], phases: ["B"], recovery: "200 m trucht", quality: true, description: "Duża liczba odcinków 200 m w rytmie." }),
  unit({ code: "K5", name: "10–12×400 m", category: "K", intensity: "I–T5K", paceZones: ["I", "T5K"], phases: ["B", "B+"], recovery: "200 m trucht", quality: true, description: "Odcinki 400 m (Raczyński, opcja 1)." }),
  unit({ code: "K6", name: "20×400 m, przerwa 200 m", category: "K", intensity: "T10K–I", paceZones: ["T10K", "I"], phases: ["B+"], recovery: "200 m trucht", quality: true, description: "Odcinki 400 m (opcja 2)." }),
  unit({ code: "K7", name: "20×400 m, przerwa 100 m", category: "K", intensity: "T10K", paceZones: ["T10K"], phases: ["S"], recovery: "100 m trucht", quality: true, description: "Odcinki 400 m z krótką przerwą (opcja 3)." }),
  unit({ code: "K8", name: "2×(10×400 m)", category: "K", intensity: "blok 1 wolniej, blok 2 szybciej", paceZones: ["T10K", "T5K"], phases: ["B+", "S"], recovery: "200 m trucht, 1 km między blokami", quality: true, description: "Dwa bloki odcinków 400 m, drugi szybszy." }),
  unit({ code: "K9", name: "12×1'", category: "K", intensity: "T5K–I", paceZones: ["T5K", "I"], phases: ["B+", "S"], recovery: "1' trucht", quality: true, description: "Minutowe odcinki." }),
  unit({ code: "K10", name: "4×80–100 m przyspieszenia", category: "K", intensity: "dynamicznie", paceZones: ["R"], phases: ["T"], description: "Pobudzenie dzień przed startem." }),

  // Długie
  unit({ code: "D1", name: "Wybieganie 16–18 km", category: "D", intensity: "L", paceZones: ["L"], phases: ALL, description: "Spokojne wybieganie." }),
  unit({ code: "D2", name: "Wybieganie 20–24 km", category: "D", intensity: "L", paceZones: ["L"], phases: ["B"], description: "Długie wybieganie pod półmaraton." }),
  unit({ code: "D3", name: "Progresywny 18 km", category: "D", intensity: "L → Q", paceZones: ["L", "Q"], phases: ["B", "B+"], insert: true, description: "Ostatnie 5 km narastająco do progu." }),
  unit({ code: "D4", name: "20 km, ostatnie 3 km @próg", category: "D", intensity: "L + Q", paceZones: ["L", "Q"], phases: ["B+"], insert: true, description: "Wybieganie z progową końcówką." }),
  unit({ code: "D5", name: "22 km z 8 km @THM", category: "D", intensity: "L + THM", paceZones: ["L", "THM"], phases: ["S"], insert: true, description: "Blok półmaratoński." }),
  unit({ code: "D6", name: "26 km z 10 km @THM", category: "D", intensity: "L + THM", paceZones: ["L", "THM"], phases: ["S"], insert: true, description: "Blok półmaratoński." }),
  unit({ code: "D7", name: "22 km z 12 km @THM", category: "D", intensity: "L + THM", paceZones: ["L", "THM"], phases: ["S"], insert: true, description: "Kluczowa jednostka bloku półmaratońskiego." }),
  unit({ code: "D8", name: "Long zmienny 6×(1 km szybko / 1 km luz)", category: "D", intensity: "L + THM", paceZones: ["L", "THM"], phases: ["B+", "S"], insert: true, description: "Wybieganie ze zmianami tempa." }),
  unit({ code: "D9", name: "Długi w terenie 18–20 km", category: "D", intensity: "L wg tętna", paceZones: ["L"], phases: ["B"], description: "Wybieganie w terenie; prowadzi tętno." }),
  unit({ code: "D10", name: "Long na zmęczonych nogach", category: "D", intensity: "L", paceZones: ["L"], phases: ["B+"], description: "Dzień po akcencie; maks. 1× na 4 tygodnie." }),

  // Podbiegi
  unit({ code: "G1", name: "8×200 m podbieg", category: "G", intensity: "na wysiłek", paceZones: [], phases: ["B"], recovery: "zbieg truchtem", description: "Podbiegi 200 m." }),
  unit({ code: "G2", name: "10×200 m podbieg", category: "G", intensity: "na wysiłek", paceZones: [], phases: ["B", "B+"], recovery: "zbieg truchtem", description: "Podbiegi 200 m." }),
  unit({ code: "G3", name: "2×(10×200 m) podbieg", category: "G", intensity: "na wysiłek", paceZones: [], phases: ["B+"], recovery: "zbieg, 1 km między blokami", description: "Dwa bloki podbiegów." }),
  unit({ code: "G4", name: "10×150 m podbieg swobodnie", category: "G", intensity: "swobodnie", paceZones: [], phases: ["B"], recovery: "zbieg truchtem", description: "Lekkie podbiegi, np. przed odcinkami w zakładce." }),
  unit({ code: "G5", name: "8×45\" podbieg", category: "G", intensity: "na wysiłek", paceZones: [], phases: ["B", "B+"], recovery: "90\"", description: "Podbiegi na czas (Almgren)." }),
  unit({ code: "G6", name: "6×300 m podbieg", category: "G", intensity: "na wysiłek", paceZones: [], phases: ["B+"], recovery: "zbieg + 1'", description: "Dłuższe podbiegi." }),
  unit({ code: "G7", name: "12×100 m stromo", category: "G", intensity: "maksymalnie", paceZones: [], phases: ["B"], recovery: "zbieg truchtem", description: "Krótkie, strome podbiegi siłowe (8–12%)." }),
  unit({ code: "G8", name: "Teren pofałdowany 10–12 km", category: "G", intensity: "E wg tętna", paceZones: ["E"], phases: ["B"], description: "Spokojny bieg po pagórkach." }),
  unit({ code: "G9", name: "6×2' podbieg", category: "G", intensity: "na wysiłek", paceZones: [], phases: ["B+"], recovery: "zbieg truchtem", description: "Długie podbiegi na czas." }),
  unit({ code: "G10", name: "6×300 m na bieżni", category: "G", intensity: "R", paceZones: ["R"], phases: ["S"], recovery: "2'", description: "Zamiennik podbiegów w sezonie startowym." }),
];

const BY_CODE = new Map(CATALOG.map((u) => [u.code, u]));

export function getUnit(code: string): CatalogUnit | undefined {
  return BY_CODE.get(code);
}

/** Poprzednia i następna jednostka wg kolejności `CATALOG` (pierwsza bez poprzedniej, ostatnia bez następnej). */
export function neighborUnits(code: string): { prev: CatalogUnit | null; next: CatalogUnit | null } {
  const i = CATALOG.findIndex((u) => u.code === code);
  if (i < 0) return { prev: null, next: null };
  return { prev: CATALOG[i - 1] ?? null, next: CATALOG[i + 1] ?? null };
}

/** Górna granica opisu meta w wynikach wyszukiwania (Google ucina dłuższe). */
export const META_DESCRIPTION_MAX = 160;

/**
 * Opis meta strony jednostki: „nazwa (kod) — opis sufiks”, zawsze ≤ 155 znaków i bez urwanych słów.
 * Gdy całość się nie mieści, najpierw odpada sufiks, potem opis jest przycinany na granicy słowa.
 */
export function catalogMetaDescription(unit: Pick<CatalogUnit, "name" | "code" | "description">, suffix: string): string {
  const limit = META_DESCRIPTION_MAX - 5;
  const head = `${unit.name} (${unit.code}) — ${unit.description}`;
  const full = `${head} ${suffix}`;
  return clipAtWord(full.length <= limit ? full : head, limit);
}

/** Jednostki pasujące do fazy i (opcjonalnie) poziomu i kategorii. */
export function unitsFor(filter: { phase?: Phase; level?: Level; category?: UnitCategory }): CatalogUnit[] {
  return CATALOG.filter(
    (u) =>
      (filter.phase === undefined || u.phases.includes(filter.phase)) &&
      (filter.level === undefined || u.levels.includes(filter.level)) &&
      (filter.category === undefined || u.category === filter.category),
  );
}

/** Czy jednostka podlega rotacji (ta sama nie dwa tygodnie z rzędu). */
export function isRotatedUnit(unit: CatalogUnit): boolean {
  if (unit.category === "E") return false;
  if (unit.category === "D") return unit.insert;
  if (unit.category === "K") return unit.quality;
  return true;
}

/** Tempa jednostki z T10K profilu, po jednym przedziale na strefę. */
export function unitPaces(unit: CatalogUnit, t10k: number): Partial<Record<PaceZone, PaceRange>> {
  const result: Partial<Record<PaceZone, PaceRange>> = {};
  for (const zone of unit.paceZones) result[zone] = zonePace(t10k, zone);
  return result;
}
