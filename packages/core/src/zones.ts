// Strefy tętna. Źródła w kolejności ważności:
// 0. granice pięciu stref przepisane z raportu z badania (`HrReportLimits`) — bez przeliczania,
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
  /** five-zone limits typed from the lab report; present only when they decided the zones above */
  report?: HrReportLimits;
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

// ── Five zones exactly as printed in a lab report ────────────────────────────

/**
 * Limits copied from the report, bpm: [bottom of zone 1, top of zone 1, top of 2, top of 3, top of 4, top of zone 5].
 * A top belongs to its own zone and the next zone starts one beat higher, so "130–150, 150–165" (shared limit) and
 * "130–150, 151–165" both read as 150 → zone 2, 151 → zone 3. Same convention as LT1 (E ends at LT1 inclusive).
 */
export type HrReportLimits = readonly [number, number, number, number, number, number];

export const HR_REPORT_LIMIT_COUNT = 6;
/** Accepted heart rate, bpm — the same range as the other heart-rate fields of the profile form. */
export const HR_REPORT_RANGE = { min: 60, max: 240 } as const;

export type HrReportErrorCode = "missing" | "range" | "order";
export type HrReportCheck =
  | { kind: "empty" }
  | { kind: "ok"; limits: HrReportLimits }
  /** one entry per field; null = this field is fine */
  | { kind: "error"; errors: (HrReportErrorCode | null)[] };

/**
 * Checks six typed limits (null = empty field, NaN = not a number). All empty = no report limits; otherwise every field
 * is required, whole bpm within `HR_REPORT_RANGE`, each strictly higher than the previous one.
 */
export function checkHrReportLimits(values: readonly (number | null)[]): HrReportCheck {
  const v = Array.from({ length: HR_REPORT_LIMIT_COUNT }, (_, i) => values[i] ?? null);
  if (v.every((x) => x === null)) return { kind: "empty" };
  const inRange = (x: number) => Number.isInteger(x) && x >= HR_REPORT_RANGE.min && x <= HR_REPORT_RANGE.max;
  let previous = -Infinity;
  const errors = v.map((x): HrReportErrorCode | null => {
    if (x === null) return "missing";
    if (!inRange(x)) return "range";
    const ordered = x > previous;
    previous = Math.max(previous, x);
    return ordered ? null : "order";
  });
  return errors.some((e) => e !== null) ? { kind: "error", errors } : { kind: "ok", limits: v as unknown as HrReportLimits };
}

/** Safe read of limits from stored JSON (`athlete_zones.hr_zones.report`); anything malformed → null (calculated zones). */
export function readHrReportLimits(hrZones: unknown): HrReportLimits | null {
  if (typeof hrZones !== "object" || hrZones === null) return null;
  const raw = (hrZones as Record<string, unknown>).report;
  if (!Array.isArray(raw) || raw.length !== HR_REPORT_LIMIT_COUNT || !raw.every((x): x is number => typeof x === "number")) return null;
  const check = checkHrReportLimits(raw);
  return check.kind === "ok" ? check.limits : null;
}

export interface HrReportZone {
  zone: 1 | 2 | 3 | 4 | 5;
  min: number;
  max: number;
}

/** The five report zones with inclusive, gap-free bounds. */
export function hrReportZones(limits: HrReportLimits): HrReportZone[] {
  return ([1, 2, 3, 4, 5] as const).map((zone) => ({ zone, min: zone === 1 ? limits[0] : limits[zone - 1]! + 1, max: limits[zone]! }));
}

/**
 * Report zones → named zones of the app:
 *   1 + 2 → E and L (easy ends at the top of zone 2), 3 → Z2 („drugi zakres”), 4 → Q (threshold), 5 → I (VO₂max).
 * `hrBands()` then cuts at the tops of zones 2, 3 and 4: easy = 1–2, steady = 3, threshold = 4, hard = 5. The outer
 * bands stay open, so beats below zone 1 or above the top of zone 5 are still counted. Race-pace zones (THM, T10K, T5K)
 * are not in such a report — `resolveHrZones` keeps calculating them from HRmax.
 */
export function hrZonesFromReport(limits: HrReportLimits): HrZone[] {
  const [z1, z2, z3, z4, z5] = hrReportZones(limits) as [HrReportZone, HrReportZone, HrReportZone, HrReportZone, HrReportZone];
  const zone = (code: HrZoneCode, from: HrReportZone, to: HrReportZone): HrZone => ({ code, min: from.min, max: to.max, source: "lab" });
  return [zone("E", z1, z2), zone("L", z1, z2), zone("Z2", z3, z3), zone("Q", z4, z4), zone("I", z5, z5)];
}

/** Wybiera najlepsze dostępne źródło i uzupełnia brakujące strefy z HRmax. Granice z raportu wygrywają ze wszystkim. */
export function resolveHrZones(input: { hrmax?: number; lthr?: number; lab?: LabThresholds; report?: HrReportLimits | null }): HrZoneSet | null {
  const { hrmax, lthr, lab } = input;
  const checked = input.report ? checkHrReportLimits(input.report) : null;
  const report: { report?: HrReportLimits } = checked?.kind === "ok" ? { report: checked.limits } : {};
  const valid = (n: number | undefined): n is number => n !== undefined && Number.isFinite(n) && n > 0;

  let source: HrZoneSource;
  let primary: HrZone[];
  if (report.report) {
    source = "lab";
    primary = hrZonesFromReport(report.report);
  } else if (lab && valid(lab.lt1) && valid(lab.lt2) && lab.lt1 < lab.lt2) {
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

  if (!valid(hrmax)) return { source, zones: primary, ...report };
  const fallback = hrZonesFromHrmax(hrmax);
  const zones = HR_ZONE_CODES.flatMap((code) => {
    const zone = primary.find((z) => z.code === code) ?? fallback.find((z) => z.code === code);
    return zone ? [zone] : [];
  });
  return { source, zones, ...report };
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
