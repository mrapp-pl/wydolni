// Publiczne strony planów (/plany/…): przykładowy tydzień z generatora — „model wybiera, kod liczy”, bez AI.
// Wejście jest stałe (data „dziś” i start), więc strona jest deterministyczna; zmiana generatora zmienia stronę i test.

import { addDays, isIsoDate, isoWeekday } from "./calendar";
import type { Level } from "./catalog";
import { type GeneratedDay, type RaceKind, generateBlock, raceWeekMonday } from "./generator";

export interface PlanPageSpec {
  /** fragment adresu: /plany/<slug> */
  slug: string;
  kind: RaceKind;
  distanceKm: number;
  /** liczba tygodni planu */
  weeks: number;
  baseWeeklyKm: number;
  level: Level;
  daysPerWeek: 4 | 5 | 6;
}

/** Strony planów: rodzaje startu, dla których generator ma przykład. */
export const PLAN_PAGES: readonly PlanPageSpec[] = [
  { slug: "5-km", kind: "5k", distanceKm: 5, weeks: 10, baseWeeklyKm: 15, level: "A", daysPerWeek: 4 },
  { slug: "10-km", kind: "10k", distanceKm: 10, weeks: 12, baseWeeklyKm: 25, level: "B", daysPerWeek: 4 },
  { slug: "polmaraton", kind: "hm", distanceKm: 21.0975, weeks: 14, baseWeeklyKm: 30, level: "B", daysPerWeek: 5 },
  { slug: "maraton", kind: "marathon", distanceKm: 42.195, weeks: 16, baseWeeklyKm: 35, level: "B", daysPerWeek: 5 },
];

/** Adresy opublikowane (każdy ma komplet tekstów w pl-plany). */
export const PUBLISHED_PLAN_SLUGS: readonly string[] = ["5-km", "10-km", "polmaraton", "maraton"];

export const getPlanPage = (slug: string): PlanPageSpec | undefined => PLAN_PAGES.find((p) => p.slug === slug);

export interface SampleDay {
  /** 1 = poniedziałek … 7 = niedziela */
  weekday: number;
  title: string;
  description: string;
  distanceKm: number;
  quality: boolean;
  long: boolean;
}

export interface SamplePlan {
  weeks: number;
  /** numer przykładowego tygodnia (od 1) */
  exampleWeek: number;
  volumeKm: number;
  peakWeekKm: number;
  longestRunKm: number;
  days: SampleDay[];
  /** dni tygodnia (ISO 1–7) bez biegania w przykładowym tygodniu */
  restWeekdays: number[];
}

// Stała data „dziś” = czwartek; blok zaczyna się w poniedziałek 2026-01-05, start jest w niedzielę ostatniego tygodnia.
const TODAY = "2026-01-01";
const FIRST_MONDAY = "2026-01-05";

/** Przykładowy plan: pierwszy tydzień budowy w fazie specyficznej (albo środkowy tydzień, gdy plan jest krótki). */
export function samplePlan(spec: PlanPageSpec): SamplePlan {
  const raceDate = addDays(FIRST_MONDAY, spec.weeks * 7 - 1);
  const block = generateBlock({
    race: { date: raceDate, distanceKm: spec.distanceKm, name: "Start", priority: "A" },
    today: TODAY,
    level: spec.level,
    baseWeeklyKm: spec.baseWeeklyKm,
    daysPerWeek: spec.daysPerWeek,
  });
  const chosen =
    block.weeks.find((w) => w.phase === "S" && w.kind === "build") ?? block.weeks[Math.floor(block.weeks.length / 2)];
  if (!chosen) throw new Error(`Brak tygodni w planie ${spec.slug}`);
  const days = block.days.filter((d: GeneratedDay) => d.week === chosen.index && d.kind === "run");
  const runDays = new Set(days.map((d) => isoWeekday(d.date)));
  const restWeekdays = [1, 2, 3, 4, 5, 6, 7].filter((n) => !runDays.has(n));
  return {
    weeks: block.weeks.length,
    exampleWeek: chosen.index,
    volumeKm: chosen.volumeKm,
    peakWeekKm: Math.max(...block.weeks.map((w) => w.volumeKm)),
    longestRunKm: Math.max(...block.days.filter((d) => d.kind === "run").map((d) => d.distanceKm)),
    restWeekdays,
    days: days.map((d) => ({
      weekday: isoWeekday(d.date),
      title: d.title,
      description: d.description,
      distanceKm: d.distanceKm,
      quality: d.quality,
      long: d.long,
    })),
  };
}

export interface PlanStartInfo {
  slug: string;
  weeks: number;
  /** Monday of the plan's first week, so that the generator plans exactly `weeks` weeks before the race */
  firstMonday: string;
  /** whether `today` is early enough: the generator starts on the next Monday (today if it is a Monday) */
  fits: boolean;
}

/**
 * Latest start of each example plan length for a race date (`YYYY-MM-DD`): the generator starts its block on the
 * next Monday and ends in the race week, so a plan of N weeks needs `firstMonday = raceWeekMonday - (N - 1) weeks`.
 * `null` for an invalid race date or a race that is not after `today`.
 */
export function planStartsForRace(raceDate: string, today: string, specs: readonly PlanPageSpec[] = PLAN_PAGES): PlanStartInfo[] | null {
  if (!isIsoDate(raceDate) || !isIsoDate(today) || raceDate <= today) return null;
  const raceMonday = raceWeekMonday(raceDate);
  return specs.map((s) => {
    const firstMonday = addDays(raceMonday, -(s.weeks - 1) * 7);
    return { slug: s.slug, weeks: s.weeks, firstMonday, fits: today <= firstMonday };
  });
}
