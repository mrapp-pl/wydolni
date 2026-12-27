// Żywienie biegacza: zapotrzebowanie (BMR, NEAT, trening, TDEE), cele z deficytem i wyjątkami,
// makroskładniki, węglowodany wg typu dnia, carbo-loading i plan żeli. Energia w kcal, masy w g.

export type Sex = "male" | "female";

export interface BodyProfile {
  weightKg: number;
  heightCm: number;
  ageYears: number;
  sex: Sex;
}

/** BMR wg Mifflina–St Jeora. */
export function bmrMifflin({ weightKg, heightCm, ageYears, sex }: BodyProfile): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === "male" ? 5 : -161);
}

export const ENERGY = {
  /** baza = BMR × 1,2 */
  baseFactor: 1.2,
  /** kcal na krok na kg masy */
  neatPerStepPerKg: 0.0005,
  /** kcal na kg na km biegu */
  runPerKgPerKm: 0.9,
  /**
   * Strength training: net kcal per kg per minute (3 kcal/kg/h, i.e. about 4 MET with the resting part taken out, which
   * is already in the base). Between resistance training with several exercises, 8-15 reps (3.5 MET) and squats or
   * deadlifts (5 MET) in the Compendium of Physical Activities: https://pacompendium.com/conditioning-exercise
   */
  strengthPerKgPerMin: 0.05,
  otherPerMin: 6,
} as const;

/** NEAT z kroków poza biegiem. */
export function neatFromSteps(input: { steps: number; runSteps?: number; weightKg: number }): number {
  const steps = Math.max(0, input.steps - (input.runSteps ?? 0));
  return steps * ENERGY.neatPerStepPerKg * input.weightKg;
}

/** Koszt biegu; kcal z zegarka ma pierwszeństwo, jeśli podane. */
export function runCost(input: { weightKg: number; distanceKm: number; deviceKcal?: number }): number {
  if (input.deviceKcal !== undefined && input.deviceKcal > 0) return input.deviceKcal;
  return ENERGY.runPerKgPerKm * input.weightKg * Math.max(0, input.distanceKm);
}

export interface DayActivity {
  steps?: number;
  /** kroki wykonane podczas biegu (odejmowane od NEAT) */
  runSteps?: number;
  runs?: { distanceKm: number; deviceKcal?: number }[];
  strengthMin?: number;
  otherMin?: number;
}

export interface EnergyBreakdown {
  bmr: number;
  base: number;
  neat: number;
  run: number;
  strength: number;
  other: number;
  tdee: number;
}

/** TDEE = baza + NEAT + trening. */
export function dailyEnergy(profile: BodyProfile, activity: DayActivity = {}): EnergyBreakdown {
  const bmr = bmrMifflin(profile);
  const base = bmr * ENERGY.baseFactor;
  const neat = neatFromSteps({ steps: activity.steps ?? 0, runSteps: activity.runSteps ?? 0, weightKg: profile.weightKg });
  const run = (activity.runs ?? []).reduce((total, r) => total + runCost({ weightKg: profile.weightKg, ...r }), 0);
  const strength = Math.max(0, activity.strengthMin ?? 0) * ENERGY.strengthPerKgPerMin * profile.weightKg;
  const other = Math.max(0, activity.otherMin ?? 0) * ENERGY.otherPerMin;
  return { bmr, base, neat, run, strength, other, tdee: base + neat + run + strength + other };
}

// --- cele kaloryczne -----------------------------------------------------------

export type NutritionDayType =
  | "rest"
  | "easy"
  | "quality"
  | "long"
  | "longWithInsert"
  | "dayBeforeLongWithInsert"
  | "loading";

/** Maksymalny deficyt jednego dnia: cel nigdy poniżej TDEE − 600. */
export const MAX_DAILY_DEFICIT = 600;

/**
 * Bezwzględny dolny próg celu kcal przy redukcji (decyzja właściciela 2026-11-11): deficyt nigdy nie sprowadza celu
 * poniżej tej wartości. Sam próg BMR u drobnych, starszych osób wypadał niżej (np. kobieta 50 kg / 160 cm / 60 lat:
 * BMR ok. 1040 kcal). Wartości to dolne granice typowych zaleceń z wytycznych AHA/ACC/TOS 2013 (1200–1500 kcal
 * dla kobiet, 1500–1800 kcal dla mężczyzn); analiza w docs/research/zywienie-zasady-a-zrodla-2026-11.md.
 * Gdy zapotrzebowanie jest niższe niż próg, cel = zapotrzebowanie (bez deficytu) — progu nie dokładamy ponad TDEE.
 */
export const MIN_DAILY_KCAL: Record<Sex, number> = { female: 1200, male: 1500 };

/** Najniższy cel dnia przy redukcji: BMR albo próg bezwzględny — co wyższe. */
export function deficitFloorKcal(bmr: number, sex: Sex): number {
  return Math.max(bmr, MIN_DAILY_KCAL[sex]);
}

/** Poniżej tego wieku nie wyznaczamy celów redukcyjnych. */
export const MIN_AGE_FOR_DEFICIT = 18;

/** Dni bez deficytu (cel = TDEE): akcent, długi, dzień przed długim z wstawką, ładowanie, tydzień startu. */
export function isDeficitExempt(dayType: NutritionDayType, raceWeek = false): boolean {
  return raceWeek || (dayType !== "rest" && dayType !== "easy");
}

export interface PlanDay {
  date: string;
  tdee: number;
  bmr: number;
  /** najniższy dopuszczalny cel dnia (deficitFloorKcal); bez niego podłogą jest BMR */
  floorKcal?: number;
  dayType: NutritionDayType;
  /** tydzień startu B/A */
  raceWeek?: boolean;
}

export interface DayTarget {
  date: string;
  kcal: number;
  deficit: number;
  exempt: boolean;
}

export interface WeeklyTargets {
  days: DayTarget[];
  /** średni deficyt na dzień po rozłożeniu */
  averageDeficit: number;
  /** false dla osób < 18 lat — wtedy cel = TDEE */
  reductionAllowed: boolean;
}

/**
 * Rozkłada deficyt tygodnia na dni wolne i easy, tak żeby średnia była możliwie bliska założonej,
 * bez schodzenia w żadnym dniu poniżej TDEE − 600 ani poniżej podłogi dnia (`floorKcal`, domyślnie BMR).
 */
export function weeklyTargets(days: PlanDay[], options: { deficitPerDay: number; ageYears: number }): WeeklyTargets {
  const reductionAllowed = options.ageYears >= MIN_AGE_FOR_DEFICIT;
  const deficits = days.map(() => 0);
  const caps = days.map((d) =>
    reductionAllowed && !isDeficitExempt(d.dayType, d.raceWeek) ? Math.max(0, Math.min(MAX_DAILY_DEFICIT, d.tdee - Math.max(d.bmr, d.floorKcal ?? 0))) : 0,
  );

  let remaining = reductionAllowed ? Math.max(0, options.deficitPerDay) * days.length : 0;
  // Równy podział z przelewaniem nadwyżki na dni, które mają jeszcze zapas.
  while (remaining > 1e-6) {
    const open = caps.map((cap, i) => i).filter((i) => caps[i]! - deficits[i]! > 1e-6);
    if (open.length === 0) break;
    const share = remaining / open.length;
    for (const i of open) {
      const add = Math.min(share, caps[i]! - deficits[i]!);
      deficits[i]! += add;
      remaining -= add;
    }
  }

  const result = days.map((d, i) => ({
    date: d.date,
    kcal: d.tdee - deficits[i]!,
    deficit: deficits[i]!,
    exempt: isDeficitExempt(d.dayType, d.raceWeek),
  }));
  const averageDeficit = days.length === 0 ? 0 : deficits.reduce((a, b) => a + b, 0) / days.length;
  return { days: result, averageDeficit, reductionAllowed };
}

/**
 * Deficyt zakładany w dni z deficytem (wolne i spokojne), gdy `averagePerDay` to średnia całego tygodnia (cel wagowy),
 * a część dni jest bez deficytu (akcent, długi bieg, start) — decyzja właściciela 2026-11-11: „stracony” deficyt
 * przenosimy na pozostałe dni. `exemptDays`: jedna flaga na dzień tygodnia (true = dzień bez deficytu).
 * Wynik = średnia × liczba dni / liczba dni z deficytem, najwyżej MAX_DAILY_DEFICIT. Bez danych o tygodniu albo gdy
 * żaden dzień nie przyjmuje deficytu zwraca samą średnią (też najwyżej limit). Dolne progi dnia (BMR, 1200 / 1500 kcal,
 * węglowodany) pilnują dalej weeklyTargets i dayTarget, więc realna średnia może wyjść niższa od założonej.
 */
export function redistributedDeficit(averagePerDay: number, exemptDays: readonly boolean[]): number {
  const average = Number.isFinite(averagePerDay) ? Math.max(0, averagePerDay) : 0;
  const open = exemptDays.filter((exempt) => !exempt).length;
  const wanted = open > 0 ? (average * exemptDays.length) / open : average;
  return Math.min(MAX_DAILY_DEFICIT, wanted);
}

// --- makroskładniki --------------------------------------------------------------

export const MACROS = {
  proteinGPerKg: 1.9,
  fatGPerKg: 0.9,
  fiberMinG: 30,
} as const;

/**
 * BMI, powyżej którego makroskładniki (g/kg) liczymy od masy ograniczonej, a nie od całej masy ciała.
 * - Białko i tłuszcz — decyzja właściciela 2026-11-11. Powód: przy nadwadze mnożniki g/kg od całej masy zajmowały
 *   prawie cały cel kcal i deficyt nie miał z czego powstać (kobieta 110 kg / 175 cm: 209 g białka i 99 g tłuszczu
 *   = 1727 kcal przy BMR 1758). Źródła: Weijs 2025 (masa najwyżej jak przy BMI 30, co najmniej 1,2 g białka/kg),
 *   Normy żywienia 2020 („masa ciała prawidłowa”).
 * - Węglowodany wg typu dnia — decyzja właściciela 2026-11-12. Powód: minimum 4 g/kg od całej masy w dzień
 *   spokojnego biegu zdejmowało deficyt (95 kg: 380 g, deficyt 370 zamiast 600 kcal; 110 kg: prawie cały).
 *   Zalecenia g/kg pochodzą z badań na sportowcach o prawidłowej masie; badań porównujących oba warianty przy
 *   nadwadze nie znaleźliśmy — to decyzja projektowa.
 * Koszt biegu i zapotrzebowanie dalej liczą się od rzeczywistej masy. Analiza: docs/research/zywienie-zasady-a-zrodla-2026-11.md.
 */
export const MACRO_REFERENCE_BMI = 25;

/** Masa do wyliczenia makroskładników: rzeczywista, ale nie większa niż masa przy BMI 25 dla danego wzrostu. */
export function macroReferenceWeightKg(weightKg: number, heightCm?: number | null): number {
  if (typeof heightCm !== "number" || !(heightCm > 0)) return weightKg;
  return Math.min(weightKg, MACRO_REFERENCE_BMI * (heightCm / 100) ** 2);
}

/**
 * Najmniejszy cel węglowodanów w dzień wolny z deficytem (g na dzień). W dzień wolny deficyt ma pierwszeństwo przed
 * minimum g/kg, ale bez tego progu u osób o dużej masie ciała (białko i tłuszcz liczone od masy zajmują prawie cały
 * cel kcal) reszta na węglowodany spadała do kilku gramów. 130 g to zalecane dzienne spożycie węglowodanów dla
 * dorosłych wg Dietary Reference Intakes (Institute of Medicine, 2005) — minimum na potrzeby mózgu.
 * Wstawiony jako bezpiecznik 2026-11-11, potwierdzony przez właściciela 2026-11-12 („Tak, zostaw 130 g”).
 */
export const REST_DAY_MIN_CARBS_G = 130;

/** Węglowodany g/kg wg typu dnia. */
export const CARBS_G_PER_KG: Record<NutritionDayType, { min: number; max: number }> = {
  rest: { min: 4, max: 5 },
  easy: { min: 4, max: 5 },
  quality: { min: 6, max: 7 },
  long: { min: 6, max: 7 },
  longWithInsert: { min: 7, max: 8 },
  dayBeforeLongWithInsert: { min: 7, max: 8 },
  loading: { min: 8, max: 10 },
};

export interface MacroTargets {
  proteinG: number;
  fatG: number;
  /** masa, od której policzono białko, tłuszcz i zakres węglowodanów (mniejsza od rzeczywistej tylko przy BMI > 25 i znanym wzroście) */
  referenceWeightKg: number;
  /** węglowodany, które mieszczą się w celu kcal */
  carbsG: number;
  carbsRangeG: { min: number; max: number };
  fiberMinG: number;
  /** ile g węglowodanów brakuje do minimum dnia (0 = OK) */
  carbsShortfallG: number;
  /** cel kcal pozwalający zjeść minimum węglowodanów — węglowodany mają pierwszeństwo przed deficytem */
  minKcalForCarbs: number;
}

/**
 * Makro na dzień. Białko, tłuszcz i zakres węglowodanów wg typu dnia liczą się od masy odniesienia
 * (`macroReferenceWeightKg` — wymaga `heightCm`; przy BMI do 25 to po prostu masa ciała).
 */
export function macroTargets(input: { kcal: number; weightKg: number; dayType: NutritionDayType; heightCm?: number | null }): MacroTargets {
  const referenceWeightKg = macroReferenceWeightKg(input.weightKg, input.heightCm);
  const proteinG = MACROS.proteinGPerKg * referenceWeightKg;
  const fatG = MACROS.fatGPerKg * referenceWeightKg;
  const carbsG = Math.max(0, (input.kcal - 4 * proteinG - 9 * fatG) / 4);
  const perKg = CARBS_G_PER_KG[input.dayType];
  const carbsRangeG = { min: perKg.min * referenceWeightKg, max: perKg.max * referenceWeightKg };
  return {
    proteinG,
    fatG,
    referenceWeightKg,
    carbsG,
    carbsRangeG,
    fiberMinG: MACROS.fiberMinG,
    carbsShortfallG: Math.max(0, carbsRangeG.min - carbsG),
    minKcalForCarbs: 4 * proteinG + 9 * fatG + 4 * carbsRangeG.min,
  };
}

export type SodiumStatus = "ok" | "warning" | "alert";

/** Sód dzienny: ostrzeżenie > 2300 mg, alarm > 4000 mg. */
export function sodiumStatus(mg: number): SodiumStatus {
  if (mg > 4000) return "alert";
  if (mg > 2300) return "warning";
  return "ok";
}

/** Przed akcentem: 1–1,5 g/kg węglowodanów 2–3 h wcześniej. */
export function preWorkoutCarbs(weightKg: number): { min: number; max: number } {
  return { min: weightKg, max: 1.5 * weightKg };
}

/** Po treningu, w ciągu godziny: ~1 g/kg węglowodanów + 30 g białka. */
export function postWorkout(weightKg: number): { carbsG: number; proteinG: number } {
  return { carbsG: weightKg, proteinG: 30 };
}

/** Kofeina przed startem: 3–4 mg/kg łącznie. */
export function caffeineRangeMg(weightKg: number): { min: number; max: number } {
  return { min: 3 * weightKg, max: 4 * weightKg };
}

/** Spadek wagi szybszy niż 0,5 kg/tydz. — sygnał niedoboru energii (przerwij deficyt). */
export function isWeightLossTooFast(previousKg: number, currentKg: number, days = 7): boolean {
  if (!(days > 0)) return false;
  return ((previousKg - currentKg) / days) * 7 > 0.5;
}

// --- start ------------------------------------------------------------------

export interface CarboLoading {
  gPerKg: { min: number; max: number };
  dailyG: { min: number; max: number };
  days: { min: number; max: number };
}

/**
 * Ładowanie węglowodanami przed startem. Bieg ≥ 90 min (np. półmaraton): 8–10 g/kg przez 1–3 dni.
 * Krótszy: bez klasycznego ładowania — dzień przed jak dzień akcentu, 6–7 g/kg.
 */
export function carboLoading(input: { weightKg: number; expectedMinutes: number }): CarboLoading {
  const long = input.expectedMinutes >= 90;
  const gPerKg = long ? CARBS_G_PER_KG.loading : CARBS_G_PER_KG.quality;
  return {
    gPerKg,
    dailyG: { min: gPerKg.min * input.weightKg, max: gPerKg.max * input.weightKg },
    days: long ? { min: 1, max: 3 } : { min: 1, max: 1 },
  };
}

export interface GelPlanInput {
  expectedSeconds: number;
  distanceKm: number;
  /** cel g węglowodanów na godzinę (domyślnie 60, maks. 90) */
  carbsPerHourG?: number;
  /** g węglowodanów w jednym żelu */
  gelCarbsG?: number;
  /** pierwszy żel nie wcześniej niż (min) */
  firstAtMin?: number;
  /** ostatni żel nie później niż tyle minut przed metą */
  lastBeforeFinishMin?: number;
}

export interface GelPlan {
  totalCarbsG: number;
  gels: { minute: number; km: number; carbsG: number }[];
}

export const GEL_DEFAULTS = {
  carbsPerHourG: 60,
  maxCarbsPerHourG: 90,
  gelCarbsG: 25,
  firstAtMin: 20,
  lastBeforeFinishMin: 15,
  /** krótsze biegi nie wymagają żeli w trakcie */
  minRaceMinutes: 60,
  /** dłuższe czasy to literówka (np. sekundy zamiast minut) — plan miałby tysiące pozycji */
  maxRaceMinutes: 24 * 60,
  /** najmniejszy sensowny żel; mniejsza wartość daje setki pozycji */
  minGelCarbsG: 5,
} as const;

/** Plan żeli w trakcie biegu: równe odstępy, liczba żeli z celu g/h. */
export function gelPlan(input: GelPlanInput): GelPlan {
  const minutes = input.expectedSeconds / 60;
  if (!(minutes >= GEL_DEFAULTS.minRaceMinutes) || minutes > GEL_DEFAULTS.maxRaceMinutes || !(input.distanceKm > 0)) {
    return { totalCarbsG: 0, gels: [] };
  }

  const perHour = Math.min(GEL_DEFAULTS.maxCarbsPerHourG, Math.max(0, input.carbsPerHourG ?? GEL_DEFAULTS.carbsPerHourG));
  const gelCarbsG = Math.max(GEL_DEFAULTS.minGelCarbsG, input.gelCarbsG ?? GEL_DEFAULTS.gelCarbsG);
  const first = input.firstAtMin ?? GEL_DEFAULTS.firstAtMin;
  const last = Math.max(first, minutes - (input.lastBeforeFinishMin ?? GEL_DEFAULTS.lastBeforeFinishMin));
  const count = gelCarbsG > 0 ? Math.ceil(((perHour * minutes) / 60 - 1e-9) / gelCarbsG) : 0;
  if (count <= 0) return { totalCarbsG: 0, gels: [] };

  const step = count === 1 ? 0 : (last - first) / (count - 1);
  const kmPerMin = input.distanceKm / minutes;
  const gels = Array.from({ length: count }, (_, i) => {
    const minute = count === 1 ? (first + last) / 2 : first + i * step;
    return { minute, km: minute * kmPerMin, carbsG: gelCarbsG };
  });
  return { totalCarbsG: count * gelCarbsG, gels };
}


/** Gotowe ustawienia planu żeli (strona „Ile żeli na półmaraton”): dystans, czas i id dystansu w kalkulatorze. */
export const GEL_PRESETS = [
  { id: "hm-2-00", distanceId: "hm", distanceKm: 21.0975, seconds: 7200 },
  { id: "hm-1-45", distanceId: "hm", distanceKm: 21.0975, seconds: 6300 },
  { id: "marathon-4-00", distanceId: "marathon", distanceKm: 42.195, seconds: 14400 },
] as const;

export type GelPreset = (typeof GEL_PRESETS)[number];

/** Liczba żeli i węglowodanów dla gotowego ustawienia przy domyślnych parametrach (liczby tylko z `gelPlan`). */
export function gelPresetAnswer(preset: Pick<GelPreset, "distanceKm" | "seconds">): { gels: number; totalCarbsG: number } {
  const plan = gelPlan({ distanceKm: preset.distanceKm, expectedSeconds: preset.seconds });
  return { gels: plan.gels.length, totalCarbsG: plan.totalCarbsG };
}
