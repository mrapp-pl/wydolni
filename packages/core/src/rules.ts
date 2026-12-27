// Walidacja tygodnia i bloku treningowego. Zwraca listę naruszeń (kod + opis po polsku);
// pusta lista = plan zgodny z zasadami. Daty jako "YYYY-MM-DD" (tylko przenoszone do naruszeń).

import { parseDecimal } from "./calculators";
import { type Level, type Phase, type UnitCategory, getUnit, isRotatedUnit } from "./catalog";
import type { PaceZone } from "./paces";
import { round1 } from "./round";
import { pluralPl } from "./text";

export interface PlannedSession {
  date: string;
  /** kod z katalogu, np. "P4" */
  unit?: string;
  /** domyślnie z katalogu */
  category?: UnitCategory;
  distanceKm: number;
  durationMin?: number;
  /** km w poszczególnych strefach (do 80/20 i limitów sesji) */
  workKm?: Partial<Record<PaceZone, number>>;
  /** akcent; domyślnie z katalogu */
  quality?: boolean;
  /** długi bieg; domyślnie z katalogu */
  long?: boolean;
  /** dose and paces were fitted to this runner's level (`level-plan.ts`), so the A/B/C recommendation does not apply */
  fitted?: boolean;
}

export type WeekKind = "build" | "recovery" | "taper" | "race";

export interface WeekPlan {
  kind?: WeekKind;
  /** training phase; "S" (race-specific) allows a larger share of hard running */
  phase?: Phase;
  sessions: PlannedSession[];
}

export type ViolationCode =
  | "TOO_MANY_QUALITY"
  | "TOO_MANY_LONG"
  | "INTENSITY_OVER_20"
  | "VO2_WITH_SPECIFIC"
  | "VO2_MORE_THAN_ONCE"
  | "SESSION_LIMIT"
  | "LONG_TOO_LONG"
  | "UNIT_NOT_FOR_LEVEL"
  | "VOLUME_JUMP"
  | "MISSING_RECOVERY_WEEK"
  | "RECOVERY_NOT_REDUCED"
  | "SAME_UNIT_CONSECUTIVE"
  | "SPECIFIC_TOO_MANY";

export interface Violation {
  code: ViolationCode;
  severity: "error" | "warning";
  message: string;
  /** numer tygodnia w bloku (od 1) */
  week?: number;
  date?: string;
  unit?: string;
}

// --- poziomy -----------------------------------------------------------------

export const LEVEL_FACTOR: Record<Level, number> = { A: 0.5, B: 0.75, C: 1 };

/** A: < 6 mies. lub < 25 km/tydz.; C: > 2 lata i ≥ 50 km/tydz.; reszta B. */
export function trainingLevel(input: { monthsRunning: number; weeklyKm: number }): Level {
  if (input.monthsRunning < 6 || input.weeklyKm < 25) return "A";
  if (input.monthsRunning > 24 && input.weeklyKm >= 50) return "C";
  return "B";
}

/** Liczba powtórzeń przeskalowana do poziomu, co najmniej 1. */
export function scaleReps(reps: number, level: Level): number {
  return Math.max(1, Math.round(reps * LEVEL_FACTOR[level]));
}

// --- limity ------------------------------------------------------------------

export const WEEK_RULES = {
  maxQuality: 2,
  maxQualityRecovery: 1,
  maxIntensityShare: 0.2,
  maxLongShare: 0.3,
  maxLongMinutes: 150,
  maxVolumeIncrease: 0.1,
  recoveryVolumeFactor: 0.8,
  maxBuildWeeksInRow: 3,
  maxSpecificPerBlock: 5,
} as const;

/**
 * Largest share of hard running in a week of the race-specific phase ("S"); every other week keeps
 * `WEEK_RULES.maxIntensityShare` (20%). Owner's number: change it only here.
 */
export const SPECIFIC_PHASE_INTENSITY_SHARE = 0.25;

/** Share of hard running allowed in a week of the given phase. */
export const maxIntensityShareFor = (phase: Phase | undefined): number =>
  phase === "S" ? SPECIFIC_PHASE_INTENSITY_SHARE : WEEK_RULES.maxIntensityShare;

/**
 * Largest share of the long run by the number of running days: with fewer runs one of them has to be a bigger part of
 * the week (three equal runs are already 33% each). Six and more days keep the classic 30%.
 */
export function maxLongShareFor(runs: number): number {
  if (runs <= 3) return 0.45;
  if (runs === 4) return 0.4;
  if (runs === 5) return 0.36;
  return WEEK_RULES.maxLongShare;
}

/** Strefy powyżej drugiego zakresu — liczą się do 20% intensywności. */
export const INTENSE_ZONES: readonly PaceZone[] = ["Q", "THM", "T10K", "T5K", "I", "R"];

/** Limity objętości pracy w jednej sesji względem km tygodnia. */
export const SESSION_LIMITS: readonly { zones: PaceZone[]; maxShare: number; maxKm?: number; label: string }[] = [
  { zones: ["Q"], maxShare: 0.1, label: "próg" },
  { zones: ["I", "T5K"], maxShare: 0.08, maxKm: 10, label: "VO₂max" },
  { zones: ["R"], maxShare: 0.05, maxKm: 8, label: "rytmy (R)" },
  { zones: ["T10K"], maxShare: 0.12, label: "tempo 10 km" },
  { zones: ["THM"], maxShare: 0.2, label: "tempo półmaratonu" },
];

/** Race-pace sessions may be a bit larger close to the race (phases S and T); the week's total still applies. */
export const SPECIFIC_SESSION_SHARE: Partial<Record<PaceZone, number>> = { T5K: 0.12, T10K: 0.16 };

/** Session limit (share of the week's km) for a zone in the given phase; null = no limit for this zone. */
export function sessionShareFor(zone: PaceZone, phase: Phase | undefined): number | null {
  const base = SESSION_LIMITS.find((l) => l.zones.includes(zone))?.maxShare ?? null;
  const specific = phase === "S" || phase === "T" ? SPECIFIC_SESSION_SHARE[zone] : undefined;
  return base === null ? null : Math.max(base, specific ?? 0);
}

// --- tydzień -----------------------------------------------------------------

interface ResolvedSession extends PlannedSession {
  quality: boolean;
  long: boolean;
}

function resolve(session: PlannedSession): ResolvedSession {
  const u = session.unit ? getUnit(session.unit) : undefined;
  const category = session.category ?? u?.category;
  const qualityByCategory = category === "P" || category === "V" || category === "S";
  return {
    ...session,
    category,
    quality: session.quality ?? u?.quality ?? qualityByCategory,
    long: session.long ?? u?.long ?? category === "D",
  };
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const pct = (share: number) => `${Math.round(share * 100)}%`;
const km = (value: number) => `${round1(value)} km`;

export function weekVolumeKm(week: WeekPlan): number {
  return sum(week.sessions.map((s) => Math.max(0, s.distanceKm)));
}

export function validateWeek(week: WeekPlan, options: { level?: Level } = {}): Violation[] {
  const sessions = week.sessions.map(resolve);
  const total = weekVolumeKm(week);
  const runs = sessions.filter((s) => s.distanceKm > 0).length;
  const violations: Violation[] = [];

  const quality = sessions.filter((s) => s.quality && !s.long);
  const maxQuality = week.kind === "recovery" ? WEEK_RULES.maxQualityRecovery : WEEK_RULES.maxQuality;
  if (quality.length > maxQuality) {
    violations.push({
      code: "TOO_MANY_QUALITY",
      severity: "error",
      message:
        week.kind === "recovery"
          ? `Tydzień regeneracyjny: ${quality.length} akcenty, dozwolony jeden.`
          : `${quality.length} akcenty w tygodniu; maksimum to 2 akcenty + długi. Trzeci zamień na easy.`,
    });
  }

  const longs = sessions.filter((s) => s.long);
  if (longs.length > 1) {
    violations.push({ code: "TOO_MANY_LONG", severity: "error", message: `${longs.length} długie biegi w tygodniu; planuj jeden.` });
  }

  if (total > 0) {
    const intense = sum(sessions.flatMap((s) => INTENSE_ZONES.map((z) => s.workKm?.[z] ?? 0)));
    const maxShare = maxIntensityShareFor(week.phase);
    if (intense > total * maxShare + 1e-9) {
      violations.push({
        code: "INTENSITY_OVER_20",
        severity: "error",
        message: `Intensywność powyżej drugiego zakresu to ${pct(intense / total)} tygodnia (${km(intense)}); limit ${pct(maxShare)}${maxShare === WEEK_RULES.maxIntensityShare ? " (80/20)" : ""}.`,
      });
    }
  }

  const vo2 = sessions.filter((s) => s.category === "V");
  if (vo2.length > 1) {
    violations.push({ code: "VO2_MORE_THAN_ONCE", severity: "error", message: `${vo2.length} sesje VO₂max w tygodniu; maksimum 1.` });
  }
  if (vo2.length > 0 && sessions.some((s) => s.category === "S")) {
    violations.push({
      code: "VO2_WITH_SPECIFIC",
      severity: "error",
      message: "VO₂max i tempo specyficzne w jednym tygodniu — rozdziel je na różne tygodnie.",
    });
  }

  for (const s of sessions) {
    if (total > 0) {
      for (const limit of SESSION_LIMITS) {
        const work = sum(limit.zones.map((z) => s.workKm?.[z] ?? 0));
        if (work <= 0) continue;
        // a limit shared by several zones grows only when all the work is in the race-pace zone
        const share = Math.min(...limit.zones.filter((z) => (s.workKm?.[z] ?? 0) > 0).map((z) => sessionShareFor(z, week.phase) ?? limit.maxShare));
        const cap = Math.min(total * share, limit.maxKm ?? Number.POSITIVE_INFINITY);
        if (work > cap + 1e-9) {
          violations.push({
            code: "SESSION_LIMIT",
            severity: "warning",
            message: `Sesja: ${limit.label} ${km(work)}, limit ${km(cap)} (${pct(share)} tygodnia${limit.maxKm ? `, maks. ${limit.maxKm} km` : ""}).`,
            date: s.date,
            ...(s.unit ? { unit: s.unit } : {}),
          });
        }
      }
    }

    if (s.long) {
      const tooFar = total > 0 && s.distanceKm > total * maxLongShareFor(runs) + 1e-9;
      const tooLong = s.durationMin !== undefined && s.durationMin > WEEK_RULES.maxLongMinutes;
      if (tooFar || tooLong) {
        violations.push({
          code: "LONG_TOO_LONG",
          severity: "warning",
          message: tooLong
            ? `Długi bieg trwa ${Math.round(s.durationMin!)} min; maksimum ok. 2,5 h.`
            : `Długi bieg to ${pct(s.distanceKm / total)} tygodnia; przy ${runs} ${pluralPl(runs, "biegu", "biegach", "biegach")} w tygodniu najwyżej ${pct(maxLongShareFor(runs))}.`,
          date: s.date,
          ...(s.unit ? { unit: s.unit } : {}),
        });
      }
    }

    if (options.level && s.unit && !s.fitted) {
      const u = getUnit(s.unit);
      if (u && !u.levels.includes(options.level)) {
        violations.push({
          code: "UNIT_NOT_FOR_LEVEL",
          severity: "warning",
          message: `Jednostka ${u.code} („${u.name}”) nie jest zalecana na poziomie ${options.level}.`,
          date: s.date,
          unit: u.code,
        });
      }
    }
  }

  return violations;
}

// --- blok --------------------------------------------------------------------

function rotatedUnits(week: WeekPlan): Set<string> {
  const codes = new Set<string>();
  for (const s of week.sessions) {
    const u = s.unit ? getUnit(s.unit) : undefined;
    if (u && isRotatedUnit(u)) codes.add(u.code);
  }
  return codes;
}

/** Walidacja bloku: każdy tydzień z osobna i zależności między tygodniami. */
export function validateBlock(weeks: WeekPlan[], options: { level?: Level } = {}): Violation[] {
  const violations: Violation[] = [];
  let lastBuildKm: number | null = null;
  let buildInRow = 0;
  let specific = 0;

  weeks.forEach((week, i) => {
    const n = i + 1;
    const kind = week.kind ?? "build";
    const volume = weekVolumeKm(week);
    for (const v of validateWeek(week, options)) violations.push({ ...v, week: n });

    if (kind === "build") {
      if (lastBuildKm !== null && lastBuildKm > 0 && volume > lastBuildKm * (1 + WEEK_RULES.maxVolumeIncrease) + 1e-9) {
        violations.push({
          code: "VOLUME_JUMP",
          severity: "error",
          message: `Objętość rośnie z ${km(lastBuildKm)} do ${km(volume)} (+${pct(volume / lastBuildKm - 1)}); maksimum +10% na tydzień.`,
          week: n,
        });
      }
      buildInRow += 1;
      if (buildInRow > WEEK_RULES.maxBuildWeeksInRow) {
        violations.push({
          code: "MISSING_RECOVERY_WEEK",
          severity: "error",
          message: `${buildInRow}. tydzień budowania z rzędu; co 4. tydzień ma być regeneracyjny (−20%).`,
          week: n,
        });
      }
      lastBuildKm = volume;
    } else {
      if (kind === "recovery" && lastBuildKm !== null && volume > lastBuildKm * WEEK_RULES.recoveryVolumeFactor + 1e-9) {
        violations.push({
          code: "RECOVERY_NOT_REDUCED",
          severity: "error",
          message: `Tydzień regeneracyjny ma ${km(volume)}; powinien mieć maks. ${km(lastBuildKm * WEEK_RULES.recoveryVolumeFactor)} (−20%).`,
          week: n,
        });
      }
      buildInRow = 0;
    }

    if (i > 0) {
      const previous = rotatedUnits(weeks[i - 1]!);
      for (const code of rotatedUnits(week)) {
        if (previous.has(code)) {
          violations.push({
            code: "SAME_UNIT_CONSECUTIVE",
            severity: "error",
            message: `Jednostka ${code} dwa tygodnie z rzędu; wybierz inną z tej samej kategorii.`,
            week: n,
            unit: code,
          });
        }
      }
    }

    specific += week.sessions.filter((s) => (s.category ?? (s.unit ? getUnit(s.unit)?.category : undefined)) === "S").length;
  });

  if (specific > WEEK_RULES.maxSpecificPerBlock) {
    violations.push({
      code: "SPECIFIC_TOO_MANY",
      severity: "warning",
      message: `${specific} sesji tempa specyficznego w bloku; zalecane maks. 4–5 na 8–10 tygodni.`,
    });
  }

  return violations;
}

// --- widełki progresji -------------------------------------------------------

export type ProgressionKind = "build" | "hold" | "recovery" | "return";

export interface ProgressionRange {
  minKm: number;
  maxKm: number;
  kind: ProgressionKind;
  /** krótki powód po polsku */
  reason: string;
  /** stała uwaga: to orientacyjne widełki wolumenu */
  note: string;
}

export const PROGRESSION_NOTE = "Widełki orientacyjne, wolumen — nie ocena zdrowia.";


export const PROGRESSION_WEEK_MAX_KM = 500;

/** Km jednego tygodnia z pola tekstowego: 0 jest dozwolone (przerwa), puste i błędne (poza 0–500) to null. */
export function progressionWeekKm(text: string): number | null {
  if (text.trim() === "") return null;
  const n = parseDecimal(text);
  return n !== null && n >= 0 && n <= PROGRESSION_WEEK_MAX_KM ? n : null;
}

/** Tygodnie od najstarszego; puste pola z przodu pomijamy, puste lub błędne dalej = null (brak wyniku). */
export function parseProgressionWeeks(fields: readonly string[]): number[] | null {
  const first = fields.findIndex((f) => f.trim() !== "");
  if (first === -1) return null;
  const values = fields.slice(first).map(progressionWeekKm);
  return values.every((v): v is number => v !== null) ? values : null;
}

/**
 * Ile km orientacyjnie na kolejny tydzień, na podstawie ostatnich tygodni (km, od najstarszego do najnowszego).
 * Progi z `WEEK_RULES`: maks. +10% na tydzień, po 3 wzrostach z rzędu tydzień regeneracyjny (−20%).
 * Po przerwie (tygodnie z 0 km) wejście ostrożniejsze. Null, gdy brak danych o bieganiu.
 */
export function progressionRange(weeks: number[]): ProgressionRange | null {
  if (weeks.length === 0 || weeks.some((w) => !Number.isFinite(w) || w < 0)) return null;
  const lastRunIdx = weeks.map((w) => w > 0).lastIndexOf(true);
  if (lastRunIdx === -1) return null;
  const note = PROGRESSION_NOTE;
  const ref = weeks[lastRunIdx]!;
  const pause = weeks.length - 1 - lastRunIdx;

  if (pause > 0) {
    // powrót po przerwie: 1 tydzień — jak wcześniej, 2–3 — ok. 80%, 4+ — ok. 60% ostatniego wolumenu
    const factor = pause === 1 ? 1 : pause <= 3 ? 0.8 : 0.6;
    const max = ref * factor;
    return {
      minKm: round1(max * 0.8),
      maxKm: round1(max),
      kind: "return",
      reason: `Przerwa: ${pause} ${pluralPl(pause, "tydzień", "tygodnie", "tygodni")} bez biegania — wracaj do ${Math.round(factor * 100)}% ostatniego wolumenu (${round1(ref)} km) i dopiero potem dokładaj.`,
      note,
    };
  }

  let rises = 0;
  for (let i = weeks.length - 1; i > 0 && weeks[i]! > weeks[i - 1]! * 1.02 && weeks[i - 1]! > 0; i--) rises += 1;

  if (rises >= WEEK_RULES.maxBuildWeeksInRow) {
    const km = ref * WEEK_RULES.recoveryVolumeFactor;
    return {
      minKm: round1(km),
      maxKm: round1(km),
      kind: "recovery",
      reason: `${rises} ${pluralPl(rises, "tydzień", "tygodnie", "tygodni")} wzrostu z rzędu — czas na tydzień lżejszy (ok. −20%).`,
      note,
    };
  }

  const prev = weeks.length > 1 ? weeks[weeks.length - 2]! : 0;
  if (prev > 0 && ref > prev * (1 + WEEK_RULES.maxVolumeIncrease) + 1e-9) {
    return {
      minKm: round1(ref * 0.9),
      maxKm: round1(ref),
      kind: "hold",
      reason: `Ostatni tydzień rósł o ${Math.round((ref / prev - 1) * 100)}% (powyżej 10%) — w kolejnym utrzymaj wolumen.`,
      note,
    };
  }

  return {
    minKm: round1(ref),
    maxKm: round1(Math.max(ref * (1 + WEEK_RULES.maxVolumeIncrease), ref + 1)),
    kind: "build",
    reason: "Możesz utrzymać wolumen albo dołożyć do ok. 10% (przy małych kilometrażach do 1 km).",
    note,
  };
}
