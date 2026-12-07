// Strefy tętna. Trzy źródła w kolejności ważności:
// 1. badanie wydolnościowe (LT1/LT2) — górna granica easy z LT1, próg wokół LT2,
// 2. LTHR (Friel),
// 3. HRmax (% z tabeli współczynników w paces.ts).
// Strefy, których wyższe źródło nie określa, uzupełniamy z HRmax (jeśli jest) — każda strefa niesie swoje źródło.

import { PACE_COEFFICIENTS, type PaceZone } from "./paces";

/** Strefy tętna mają te same skróty co tempa (bez R — tam tętno nie jest miarą). */
export type HrZoneCode = Exclude<PaceZone, "R">;

export const HR_ZONE_CODES: readonly HrZoneCode[] = ["E", "L", "Z2", "Q", "THM", "T10K", "T5K", "I"];

export type HrZoneSource = "lab" | "lthr" | "hrmax";

/** Granice w uderzeniach/min, włącznie; null = bez ograniczenia z tej strony. */
export interface HrZone {
  code: HrZoneCode;
  min: number | null;
  max: number | null;
  source: HrZoneSource;
}

export interface HrZoneSet {
  /** źródło nadrzędne (najważniejsze dostępne) */
  source: HrZoneSource;
  zones: HrZone[];
}

export interface LabThresholds {
  /** tętno na pierwszym progu (LT1 / VT1) */
  lt1: number;
  /** tętno na drugim progu (LT2 / VT2) */
  lt2: number;
}

const pct = (base: number, percent: number | null) => (percent === null ? null : Math.round((base * percent) / 100));

/** Strefy z HRmax wg % HRmax z tabeli współczynników. */
export function hrZonesFromHrmax(hrmax: number): HrZone[] {
  const zones: HrZone[] = [];
  for (const code of HR_ZONE_CODES) {
    const bounds = PACE_COEFFICIENTS[code].hrmaxPct;
    if (bounds === null) continue;
    zones.push({ code, min: pct(hrmax, bounds.min), max: pct(hrmax, bounds.max), source: "hrmax" });
  }
  return zones;
}

/** Friel: E/L < 89% LTHR, Z2 90–94%, Q 95–102%, I > 103%. */
export const FRIEL_LTHR_PCT: Partial<Record<HrZoneCode, { min: number | null; max: number | null }>> = {
  E: { min: null, max: 89 },
  L: { min: null, max: 89 },
  Z2: { min: 90, max: 94 },
  Q: { min: 95, max: 102 },
  I: { min: 103, max: null },
};

/**
 * Strefy z LTHR (Friel). Nie obejmuje THM/T10K/T5K.
 * Granice bez luk: górna granica strefy = dolna następnej − 1 (procenty zaokrąglane osobno dawały np. przy
 * LTHR 172 „E ≤ 153, Z2 od 155” — tętno 154 nie należało do żadnej strefy).
 */
export function hrZonesFromLthr(lthr: number): HrZone[] {
  const min = (code: HrZoneCode) => pct(lthr, FRIEL_LTHR_PCT[code]?.min ?? null);
  const z2 = min("Z2");
  const q = min("Q");
  const i = min("I");
  const below = (next: number | null) => (next === null ? null : next - 1);
  const ceiling: Partial<Record<HrZoneCode, number | null>> = { E: below(z2), L: below(z2), Z2: below(q), Q: below(i), I: null };
  const zones: HrZone[] = [];
  for (const code of HR_ZONE_CODES) {
    if (!FRIEL_LTHR_PCT[code]) continue;
    zones.push({ code, min: min(code), max: ceiling[code] ?? null, source: "lthr" });
  }
  return zones;
}

/**
 * Strefy z badania: E i L do LT1 włącznie, Z2 od LT1 do początku progu,
 * próg i VO₂max wg Friela liczone od LT2 (LT2 ≈ LTHR).
 */
export function hrZonesFromLab({ lt1, lt2 }: LabThresholds): HrZone[] {
  const friel = hrZonesFromLthr(lt2);
  const q = friel.find((z) => z.code === "Q");
  const qMin = q?.min ?? lt2;
  return [
    { code: "E", min: null, max: lt1, source: "lab" },
    { code: "L", min: null, max: lt1, source: "lab" },
    { code: "Z2", min: lt1 + 1, max: qMin - 1, source: "lab" },
    ...friel.filter((z) => z.code === "Q" || z.code === "I").map((z) => ({ ...z, source: "lab" as const })),
  ];
}

/** Wybiera najlepsze dostępne źródło i uzupełnia brakujące strefy z HRmax. */
export function resolveHrZones(input: { hrmax?: number; lthr?: number; lab?: LabThresholds }): HrZoneSet | null {
  const { hrmax, lthr, lab } = input;
  const valid = (n: number | undefined): n is number => n !== undefined && Number.isFinite(n) && n > 0;

  let source: HrZoneSource;
  let primary: HrZone[];
  if (lab && valid(lab.lt1) && valid(lab.lt2) && lab.lt1 < lab.lt2) {
    source = "lab";
    primary = hrZonesFromLab(lab);
  } else if (valid(lthr)) {
    source = "lthr";
    primary = hrZonesFromLthr(lthr);
  } else if (valid(hrmax)) {
    return { source: "hrmax", zones: hrZonesFromHrmax(hrmax) };
  } else {
    return null;
  }

  if (!valid(hrmax)) return { source, zones: primary };
  const fallback = hrZonesFromHrmax(hrmax);
  const zones = HR_ZONE_CODES.flatMap((code) => {
    const zone = primary.find((z) => z.code === code) ?? fallback.find((z) => z.code === code);
    return zone ? [zone] : [];
  });
  return { source, zones };
}

/** Strefa 1–5 wg metody Karvonena (rezerwa tętna), granice w uderzeniach/min, włącznie. */
export interface KarvonenZone {
  zone: 1 | 2 | 3 | 4 | 5;
  min: number;
  max: number;
  /** granice jako % rezerwy tętna (HRmax − tętno spoczynkowe) */
  pctMin: number;
  pctMax: number;
}

const KARVONEN_PCT: readonly (readonly [KarvonenZone["zone"], number, number])[] = [
  [1, 50, 60],
  [2, 60, 70],
  [3, 70, 80],
  [4, 80, 90],
  [5, 90, 100],
];

/**
 * Strefy 1–5 metodą Karvonena: tętno docelowe = spoczynek + % × (HRmax − spoczynek).
 * Granice bez luk (górna = dolna następnej − 1); strefa 5 kończy się na HRmax.
 * Zwraca null, gdy dane są niepoprawne (spoczynek ≥ HRmax, wartości nieskończone albo ≤ 0).
 */
export function karvonenZones(hrmax: number, hrRest: number): KarvonenZone[] | null {
  if (![hrmax, hrRest].every((n) => Number.isFinite(n) && n > 0) || hrRest >= hrmax) return null;
  const reserve = hrmax - hrRest;
  const at = (percent: number) => Math.round(hrRest + (reserve * percent) / 100);
  return KARVONEN_PCT.map(([zone, pctMin, pctMax]) => ({
    zone,
    min: at(pctMin),
    max: zone === 5 ? hrmax : at(pctMax) - 1,
    pctMin,
    pctMax,
  }));
}

export type HrBandCode = "easy" | "steady" | "threshold" | "hard";
export const HR_BAND_CODES: readonly HrBandCode[] = ["easy", "steady", "threshold", "hard"];

export interface HrBand {
  code: HrBandCode;
  /** inclusive bounds in bpm; null = open on that side */
  min: number | null;
  max: number | null;
}

/**
 * Four disjoint, gap-free heart-rate bands for "time in zones" on an activity (#1550). The named zones overlap
 * (E/L, Q/THM/T10K/I), so shares of time would not add up; the bands cut the range at the tops of E, Z2 and Q instead:
 * easy ≤ E.max, steady up to Z2.max, threshold up to Q.max, hard above. Null when the set lacks E, Z2 or Q or their
 * tops are not increasing.
 */
export function hrBands(set: HrZoneSet | null | undefined): HrBand[] | null {
  const top = (code: HrZoneCode) => set?.zones.find((z) => z.code === code)?.max ?? null;
  const e = top("E");
  const z2 = top("Z2");
  const q = top("Q");
  if (e === null || z2 === null || q === null || !(e < z2 && z2 < q)) return null;
  return [
    { code: "easy", min: null, max: e },
    { code: "steady", min: e + 1, max: z2 },
    { code: "threshold", min: z2 + 1, max: q },
    { code: "hard", min: q + 1, max: null },
  ];
}
