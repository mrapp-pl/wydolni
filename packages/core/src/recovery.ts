// Flagi regeneracji: tętno spoczynkowe, HRV, sen, gotowość, infekcja i spadek jakości akcentów.
// Progi są indywidualne i przychodzą w parametrach — nie ma jednych wartości dla wszystkich.
// Każda flaga = propozycja zamiany najbliższego akcentu na easy. Daty jako "YYYY-MM-DD".

import { pluralPl } from "./text";

export interface RecoveryThresholds {
  /** flaga, gdy RHR powyżej tej wartości */
  rhrMax?: number;
  /** flaga, gdy HRV poniżej tej wartości */
  hrvMin?: number;
  /** flaga, gdy sen krótszy niż tyle godzin… */
  sleepMinHours?: number;
  /** …przez co najmniej tyle ostatnich dni z rzędu */
  sleepDays?: number;
  /** flaga, gdy gotowość (0–100) poniżej tej wartości */
  readinessMin?: number;
  /** flaga, gdy tyle ostatnich akcentów z rzędu wypadło słabiej */
  declinedQualityInRow?: number;
}

export const RECOVERY_DEFAULTS = {
  sleepMinHours: 6.5,
  sleepDays: 2,
  readinessMin: 50,
  declinedQualityInRow: 2,
} as const;

export interface DailyReadings {
  date: string;
  rhr?: number;
  hrv?: number;
  sleepHours?: number;
  readiness?: number;
  illness?: boolean;
}

export interface QualitySessionResult {
  date: string;
  declined: boolean;
}

export type RecoveryFlagCode = "RHR_HIGH" | "HRV_LOW" | "SLEEP_SHORT" | "READINESS_LOW" | "ILLNESS" | "QUALITY_DECLINE";

export interface RecoveryFlag {
  code: RecoveryFlagCode;
  message: string;
  date?: string;
}

export interface RecoveryAssessment {
  flags: RecoveryFlag[];
  /** zaproponuj zamianę akcentu na easy */
  suggestEasy: boolean;
}

const byDate = <T extends { date: string }>(items: T[]) => [...items].sort((a, b) => a.date.localeCompare(b.date));

/** Ocena na dziś: ostatni wpis w `readings` to dzień bieżący. */
export function assessRecovery(input: {
  readings: DailyReadings[];
  qualitySessions?: QualitySessionResult[];
  thresholds: RecoveryThresholds;
}): RecoveryAssessment {
  const t = { ...RECOVERY_DEFAULTS, ...input.thresholds };
  const readings = byDate(input.readings);
  const today = readings[readings.length - 1];
  const flags: RecoveryFlag[] = [];

  if (today) {
    if (t.rhrMax !== undefined && today.rhr !== undefined && today.rhr > t.rhrMax) {
      flags.push({ code: "RHR_HIGH", message: `Tętno spoczynkowe ${today.rhr} powyżej Twojego progu ${t.rhrMax}.`, date: today.date });
    }
    if (t.hrvMin !== undefined && today.hrv !== undefined && today.hrv < t.hrvMin) {
      flags.push({ code: "HRV_LOW", message: `HRV ${today.hrv} poniżej Twojego progu ${t.hrvMin}.`, date: today.date });
    }
    if (today.readiness !== undefined && today.readiness < t.readinessMin) {
      flags.push({ code: "READINESS_LOW", message: `Gotowość ${today.readiness} poniżej ${t.readinessMin}.`, date: today.date });
    }
    if (today.illness) {
      flags.push({ code: "ILLNESS", message: "Infekcja — akcent zamień na easy albo odpoczynek.", date: today.date });
    }
  }

  const recentSleep = readings.slice(-t.sleepDays);
  if (
    t.sleepDays > 0 &&
    recentSleep.length === t.sleepDays &&
    recentSleep.every((r) => r.sleepHours !== undefined && r.sleepHours < t.sleepMinHours)
  ) {
    flags.push({
      code: "SLEEP_SHORT",
      message: `Sen krótszy niż ${String(t.sleepMinHours).replace(".", ",")} h przez ${t.sleepDays} ${pluralPl(t.sleepDays, "dzień", "dni", "dni")} z rzędu.`,
      date: today?.date ?? recentSleep[recentSleep.length - 1]!.date,
    });
  }

  const recentQuality = byDate(input.qualitySessions ?? []).slice(-t.declinedQualityInRow);
  if (
    t.declinedQualityInRow > 0 &&
    recentQuality.length === t.declinedQualityInRow &&
    recentQuality.every((q) => q.declined)
  ) {
    flags.push({
      code: "QUALITY_DECLINE",
      message: `Spadek jakości ${t.declinedQualityInRow} akcentów z rzędu.`,
      date: recentQuality[recentQuality.length - 1]!.date,
    });
  }

  return { flags, suggestEasy: flags.length > 0 };
}

/**
 * Czy akcent wypadł słabiej niż plan: tempo wolniejsze o więcej niż tolerancja
 * albo tempo zgodne, ale tętno wyższe o więcej niż tolerancja.
 */
export function isQualityDeclined(input: {
  plannedPaceSecPerKm: number;
  actualPaceSecPerKm: number;
  expectedHr?: number;
  actualHr?: number;
  paceToleranceSec?: number;
  hrTolerance?: number;
}): boolean {
  const paceTolerance = input.paceToleranceSec ?? 3;
  const hrTolerance = input.hrTolerance ?? 3;
  if (input.actualPaceSecPerKm - input.plannedPaceSecPerKm > paceTolerance) return true;
  if (input.expectedHr !== undefined && input.actualHr !== undefined) {
    return input.actualHr - input.expectedHr > hrTolerance;
  }
  return false;
}
