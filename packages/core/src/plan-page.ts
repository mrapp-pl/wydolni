// Publiczne strony planów (/plany/…): przykładowy tydzień z generatora — „model wybiera, kod liczy”, bez AI.
// Wejście jest stałe (data „dziś” i start), więc strona jest deterministyczna; zmiana generatora zmienia stronę i test.

import { addDays, isoWeekday } from "./calendar";
import type { Level } from "./catalog";
import { type GeneratedDay, type RaceKind, generateBlock } from "./generator";
import { paceTableBySlug } from "./pace-table";
import { RACE_TARGETS } from "./race-targets";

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

/** Max /tempo goal links in the "See also" block of a plan page. */
export const PLAN_SEE_ALSO_MAX_GOALS = 6;

export interface PlanSeeAlso {
  /** /tempo/<slug> goal pages for the plan's distance, fastest first, spread across the available range */
  goalSlugs: string[];
  /** /tabela-tempa/<slug> for the plan's distance, or null when there is no such page */
  tableSlug: string | null;
}

/** Onward links for /plany/<slug>: up to 6 goal pages evenly spread over the goals of the same distance, and the pace table. */
export function planSeeAlso(slug: string): PlanSeeAlso {
  const spec = getPlanPage(slug);
  if (!spec) return { goalSlugs: [], tableSlug: null };
  const goals = RACE_TARGETS.filter((r) => r.distance === spec.kind).sort((a, b) => a.targetSeconds - b.targetSeconds);
  const max = PLAN_SEE_ALSO_MAX_GOALS;
  const picked =
    goals.length <= max ? goals : Array.from({ length: max }, (_, i) => goals[Math.round((i * (goals.length - 1)) / (max - 1))] as (typeof goals)[number]);
  return { goalSlugs: picked.map((g) => g.slug), tableSlug: paceTableBySlug(slug) ? slug : null };
}
