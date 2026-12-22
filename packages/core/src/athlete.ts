// Profil biegacza → T10K, tempa stref, tempo progowe i strefy tętna w jednym wywołaniu
// (web, mobile i agenci liczą to samo). Źródła: wynik bazowy (start/test) i dane z badania.

import { DISTANCE_KM, type PaceRange, type PaceZone, type T10kSource, type ThresholdPace, fitnessIndex, t10kFromResult, thresholdPace, trainingPaces } from "./paces";
import { type HrReportLimits, type HrZoneSet, resolveHrZones } from "./zones";

export interface AthleteInput {
  basis?: T10kSource | null;
  /** T10K podane wprost (np. z wyniku na nietypowym dystansie) — gdy brak wyniku bazowego */
  t10k?: number | null;
  hrmax?: number | null;
  lthr?: number | null;
  lt1?: number | null;
  lt2?: number | null;
  /** tempo na LT2 z badania (s/km) */
  lt2PaceSecPerKm?: number | null;
  /** five-zone limits copied from the lab report; win over every calculated heart-rate zone */
  hrReport?: HrReportLimits | null;
}

export interface AthleteZones {
  t10k: number | null;
  paces: Record<PaceZone, PaceRange> | null;
  threshold: ThresholdPace | null;
  hr: HrZoneSet | null;
  fitnessIndex: number | null;
}

const num = (v: number | null | undefined) => (v !== null && v !== undefined && Number.isFinite(v) && v > 0 ? v : undefined);

function basisFitnessIndex(basis: T10kSource): number | null {
  switch (basis.kind) {
    case "5k":
      return fitnessIndex(DISTANCE_KM["5k"], basis.timeSeconds);
    case "10k":
      return fitnessIndex(DISTANCE_KM["10k"], basis.timeSeconds);
    case "hm":
      return fitnessIndex(DISTANCE_KM.hm, basis.timeSeconds);
    case "test30":
      return fitnessIndex(basis.distanceKm, 30 * 60);
  }
}

export function athleteZones(input: AthleteInput): AthleteZones {
  const t10k = input.basis ? t10kFromResult(input.basis) : (num(input.t10k) ?? null);
  const index = input.basis ? basisFitnessIndex(input.basis) : null;
  const lt1 = num(input.lt1);
  const lt2 = num(input.lt2);
  const hr = resolveHrZones({
    ...(num(input.hrmax) ? { hrmax: num(input.hrmax) } : {}),
    ...(num(input.lthr) ? { lthr: num(input.lthr) } : {}),
    ...(lt1 && lt2 ? { lab: { lt1, lt2 } } : {}),
    ...(input.hrReport ? { report: input.hrReport } : {}),
  });
  const lt2Pace = num(input.lt2PaceSecPerKm);
  return {
    t10k,
    paces: t10k === null ? null : trainingPaces(t10k),
    threshold:
      t10k === null
        ? null
        : thresholdPace({ t10k, ...(index ? { fitnessIndex: index } : {}), ...(lt2Pace ? { lt2PaceSecPerKm: lt2Pace } : {}) }),
    hr,
    fitnessIndex: index,
  };
}

export type ZoneSourceKind = "lab_test" | "race" | "field_test" | "manual";

/** Źródło wersji stref: badanie > start > test 30 min > ręcznie. */
export function zoneSourceOf(input: AthleteInput): ZoneSourceKind {
  if (input.hrReport || (num(input.lt1) && num(input.lt2))) return "lab_test";
  if (input.basis && input.basis.kind !== "test30") return "race";
  if (input.basis?.kind === "test30") return "field_test";
  return "manual";
}

/** Minimalny wiek konta (rok urodzenia + oświadczenie). */
export const MIN_ACCOUNT_AGE = 16;

/** Wiek w danym roku (rok urodzenia bez daty dziennej — ostrożnie: ukończone lata w tym roku). */
export function ageInYear(birthYear: number, year: number): number {
  return year - birthYear;
}

/** Czy rok urodzenia pozwala na konto (≥ 16 lat w bieżącym roku) i jest realny. */
export function isAllowedBirthYear(birthYear: number, currentYear: number): boolean {
  return Number.isInteger(birthYear) && birthYear >= currentYear - 100 && ageInYear(birthYear, currentYear) >= MIN_ACCOUNT_AGE;
}

/** Zakres wzrostu przyjmowany w profilu (cm). */
export const HEIGHT_CM_MIN = 120;
export const HEIGHT_CM_MAX = 230;

/** Czy wzrost (cm, liczba całkowita) mieści się w realnym zakresie 120–230. */
export function isAllowedHeightCm(cm: number): boolean {
  return Number.isInteger(cm) && cm >= HEIGHT_CM_MIN && cm <= HEIGHT_CM_MAX;
}
