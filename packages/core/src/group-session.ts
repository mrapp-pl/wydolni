// Trening grupowy: to samo zadanie, kilka grup o różnej formie. Grupy to „A/B/C…” (bez imion).
// Tempa z T10K grupy (t10kFromResult + zonePace); zaokrąglanie tylko przez helpery z time.ts na wyświetlaniu.

import { formatDuration, formatPace } from "./time";
import { t10kFromResult, zonePace, type PaceRange, type PaceZone, type T10kSource } from "./paces";

export const MAX_GROUPS = 5;
export const MAX_REPS = 30;
const GROUP_LABELS = ["A", "B", "C", "D", "E"] as const;

export interface GroupWorkout {
  reps: number;
  /** dystans jednego odcinka w metrach */
  distanceM: number;
  zone: PaceZone;
  /** przerwa między odcinkami (s) */
  restS: number;
}

export interface GroupInput {
  result: T10kSource;
}

export interface GroupPlan {
  label: string;
  /** tempo docelowe (s/km) — środek przedziału strefy */
  paceSPerKm: number;
  range: PaceRange;
  /** czas jednego odcinka (s, niezaokrąglony) */
  repSeconds: number;
  /** czas samych odcinków (bez przerw) */
  workSeconds: number;
}

/** Tempa i czasy odcinków dla 1–5 grup; null, gdy wejście jest poza limitami albo wynik grupy nie daje T10K. */
export function groupPaces(workout: GroupWorkout, groups: readonly GroupInput[]): GroupPlan[] | null {
  if (groups.length < 1 || groups.length > MAX_GROUPS) return null;
  if (!Number.isInteger(workout.reps) || workout.reps < 1 || workout.reps > MAX_REPS) return null;
  if (!Number.isFinite(workout.distanceM) || !(workout.distanceM > 0) || !Number.isFinite(workout.restS) || !(workout.restS >= 0)) return null;
  const plans: GroupPlan[] = [];
  for (const [i, g] of groups.entries()) {
    const t10k = t10kFromResult(g.result);
    if (t10k === null) return null;
    const range = zonePace(t10k, workout.zone);
    const pace = (range.fast + range.slow) / 2;
    const repSeconds = pace * (workout.distanceM / 1000);
    plans.push({ label: GROUP_LABELS[i]!, paceSPerKm: pace, range, repSeconds, workSeconds: repSeconds * workout.reps });
  }
  return plans;
}

/** Opóźnienia startu (pełne sekundy) tak, by grupy kończyły odcinek razem: najwolniejsza startuje od razu (0),
 *  szybsze czekają różnicę czasu odcinka. Kolejność jak na wejściu. */
export function staggerStarts(plans: readonly GroupPlan[]): number[] {
  const slowest = Math.max(...plans.map((p) => p.repSeconds));
  return plans.map((p) => Math.round(slowest - p.repSeconds));
}

export const VOLUME_VARIANT_IDS = ["lighter", "base", "stronger"] as const;
export type VolumeVariantId = (typeof VOLUME_VARIANT_IDS)[number];

export interface VolumeVariant {
  id: VolumeVariantId;
  workout: GroupWorkout;
}

const VARIANT_REPS_FACTOR = 0.3;

/** Trzy warianty objętości tego samego treningu: lżejszy (ok. −30% powtórzeń, przerwa dłuższa o 30%), bazowy
 *  i mocniejszy (ok. +30% powtórzeń, max MAX_REPS, przerwa bez zmian). Powtórzenia: pełne, min. 1; przerwa: pełne
 *  sekundy. Przy bardzo małej liczbie powtórzeń warianty mogą się pokrywać z bazowym. null dla wejścia poza limitami. */
export function volumeVariants(workout: GroupWorkout): VolumeVariant[] | null {
  if (!Number.isInteger(workout.reps) || workout.reps < 1 || workout.reps > MAX_REPS) return null;
  if (!Number.isFinite(workout.distanceM) || !(workout.distanceM > 0) || !Number.isFinite(workout.restS) || !(workout.restS >= 0)) return null;
  const lighterReps = Math.max(1, Math.round(workout.reps * (1 - VARIANT_REPS_FACTOR)));
  const strongerReps = Math.min(MAX_REPS, Math.max(1, Math.round(workout.reps * (1 + VARIANT_REPS_FACTOR))));
  return [
    { id: "lighter", workout: { ...workout, reps: lighterReps, restS: Math.round(workout.restS * (1 + VARIANT_REPS_FACTOR)) } },
    { id: "base", workout: { ...workout } },
    { id: "stronger", workout: { ...workout, reps: strongerReps } },
  ];
}

export interface GroupAnnouncementInput {
  /** dzień treningu, `YYYY-MM-DD` (lokalnie) */
  date: string;
  /** godzina `HH:MM`, opcjonalnie */
  time?: string;
  place?: string;
  warmup?: string;
  /** plan B na pogodę, opcjonalnie */
  rainPlan?: string;
  workout: GroupWorkout;
  plans: readonly GroupPlan[];
}

const WEEKDAYS_PL = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"] as const;
const ANNOUNCEMENT_ZONE_LABEL: Record<PaceZone, string> = {
  E: "łatwe", L: "długie", Z2: "strefa 2", Q: "jakość", THM: "tempo półmaratonu",
  T10K: "tempo 10 km", T5K: "tempo 5 km", I: "interwały", R: "powtórzenia szybkie",
};

function distanceLabel(m: number): string {
  return m % 1000 === 0 ? `${m / 1000} km` : `${m} m`;
}

/** Krótkie ogłoszenie treningu grupowego (PL) do wklejenia w komunikator: termin, miejsce, rozgrzewka, zadanie,
 *  tempa i czas odcinka każdej grupy, plan B. Tempa i czasy tylko przez formatPace/formatDuration (nigdy „4:60”).
 *  Bez imion — grupy to A/B/C. null dla błędnej daty/godziny albo pustej listy grup. */
export function formatGroupAnnouncement(input: GroupAnnouncementInput): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.date);
  if (!m || input.plans.length === 0) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return null;
  if (input.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) return null;
  const { workout: w } = input;
  if (!Number.isInteger(w.reps) || w.reps < 1 || !(w.distanceM > 0) || !(w.restS >= 0)) return null;

  const when = `${WEEKDAYS_PL[probe.getUTCDay()]} ${String(d).padStart(2, "0")}.${String(mo).padStart(2, "0")}.${y}`;
  const lines: string[] = [`Trening grupowy — ${when}${input.time ? `, godz. ${input.time}` : ""}`];
  const place = input.place?.trim();
  if (place) lines.push(`Miejsce: ${place}`);
  const warmup = input.warmup?.trim();
  if (warmup) lines.push(`Rozgrzewka: ${warmup}`);
  lines.push(
    `Zadanie: ${w.reps} × ${distanceLabel(w.distanceM)} (${ANNOUNCEMENT_ZONE_LABEL[w.zone]}), przerwa ${formatDuration(w.restS)}`,
  );
  for (const p of input.plans) {
    lines.push(`Grupa ${p.label}: ${formatPace(p.paceSPerKm)}/km, odcinek ok. ${formatDuration(p.repSeconds)}`);
  }
  const rain = input.rainPlan?.trim();
  if (rain) lines.push(`Plan B na pogodę: ${rain}`);
  return lines.join("\n");
}
