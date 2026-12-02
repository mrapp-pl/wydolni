// Typical age categories in Polish road races (M30, K40, ...): ten-year bands by age on the day of the race (or birth year,
// which the organiser's regulations decide). Bands differ between organisers, so this is an illustration, never a ruling.

export type AgeCategorySex = "M" | "K";

export interface AgeBand {
  /** category code without the sex letter, e.g. "30" for M30 / K30 */
  code: string;
  /** first and last age in the band; `toAge` is null for the open-ended last band */
  fromAge: number;
  toAge: number | null;
}

/** Typical ten-year bands: 16-19, 20-29, 30-39, ... 70+. */
export const TYPICAL_AGE_BANDS: readonly AgeBand[] = [
  { code: "16", fromAge: 16, toAge: 19 },
  { code: "20", fromAge: 20, toAge: 29 },
  { code: "30", fromAge: 30, toAge: 39 },
  { code: "40", fromAge: 40, toAge: 49 },
  { code: "50", fromAge: 50, toAge: 59 },
  { code: "60", fromAge: 60, toAge: 69 },
  { code: "70", fromAge: 70, toAge: null },
];

/** Band for a whole age in years; null below 16, above 120 or for a non-integer. */
export function typicalAgeBand(age: number): AgeBand | null {
  if (!Number.isInteger(age) || age < 16 || age > 120) return null;
  return TYPICAL_AGE_BANDS.find((b) => age >= b.fromAge && (b.toAge === null || age <= b.toAge)) ?? null;
}

/** "M30" / "K40" for a sex letter and age; null when the age falls outside the typical bands. */
export function typicalAgeCategory(sex: AgeCategorySex, age: number): string | null {
  const band = typicalAgeBand(age);
  return band ? `${sex}${band.code}` : null;
}

/** Range text for a band: "30-39" or "70+" (en dash is added by the caller's translation if needed). */
export function ageBandRange(band: AgeBand): string {
  return band.toAge === null ? `${band.fromAge}+` : `${band.fromAge}–${band.toAge}`;
}
