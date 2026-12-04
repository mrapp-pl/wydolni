// Publiczne strony planów (/plany/…): przykładowy tydzień z generatora — „model wybiera, kod liczy”, bez AI.
// Wejście jest stałe (data „dziś” i start), więc strona jest deterministyczna; zmiana generatora zmienia stronę i test.

import { addDays, isoWeekday } from "./calendar";
import type { Level } from "./catalog";
import { type GeneratedDay, type RaceKind, generateBlock } from "./generator";
import { paceTableBySlug } from "./pace-table";
import { PLAN_VARIANT_BASE } from "./plan-variant-slugs";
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
  /** slug of the base plan page for the same distance, set only on variants */
  variantOf?: string;
}

/** Strony planów: rodzaje startu, dla których generator ma przykład. */
const BASE_SPECS: readonly PlanPageSpec[] = [
  { slug: "5-km", kind: "5k", distanceKm: 5, weeks: 10, baseWeeklyKm: 15, level: "A", daysPerWeek: 4 },
  { slug: "10-km", kind: "10k", distanceKm: 10, weeks: 12, baseWeeklyKm: 25, level: "B", daysPerWeek: 4 },
  { slug: "15-km", kind: "10k", distanceKm: 15, weeks: 12, baseWeeklyKm: 28, level: "B", daysPerWeek: 4 },
  { slug: "polmaraton", kind: "hm", distanceKm: 21.0975, weeks: 14, baseWeeklyKm: 30, level: "B", daysPerWeek: 5 },
  { slug: "maraton", kind: "marathon", distanceKm: 42.195, weeks: 16, baseWeeklyKm: 35, level: "B", daysPerWeek: 5 },
  // Variants by plan length and running days per week (self-canonical pages for specific queries).
  { slug: "5-km-8-tygodni", kind: "5k", distanceKm: 5, weeks: 8, baseWeeklyKm: 20, level: "A", daysPerWeek: 4 },
  { slug: "10-km-8-tygodni", kind: "10k", distanceKm: 10, weeks: 8, baseWeeklyKm: 25, level: "B", daysPerWeek: 4 },
  { slug: "10-km-5-dni", kind: "10k", distanceKm: 10, weeks: 12, baseWeeklyKm: 30, level: "B", daysPerWeek: 5 },
  { slug: "polmaraton-10-tygodni", kind: "hm", distanceKm: 21.0975, weeks: 10, baseWeeklyKm: 30, level: "B", daysPerWeek: 4 },
  { slug: "polmaraton-16-tygodni", kind: "hm", distanceKm: 21.0975, weeks: 16, baseWeeklyKm: 25, level: "A", daysPerWeek: 4 },
  { slug: "maraton-20-tygodni", kind: "marathon", distanceKm: 42.195, weeks: 20, baseWeeklyKm: 35, level: "B", daysPerWeek: 5 },
  { slug: "maraton-4-dni", kind: "marathon", distanceKm: 42.195, weeks: 18, baseWeeklyKm: 30, level: "B", daysPerWeek: 4 },
];

export const PLAN_PAGES: readonly PlanPageSpec[] = BASE_SPECS.map((p) => {
  const variantOf = PLAN_VARIANT_BASE[p.slug];
  return variantOf ? { ...p, variantOf } : p;
});

/** Base plan pages (one per distance); variants link back to them. */
export const BASE_PLAN_PAGES: readonly PlanPageSpec[] = PLAN_PAGES.filter((p) => !p.variantOf);

/** Variant pages by plan length or days per week. */
export const PLAN_VARIANTS: readonly PlanPageSpec[] = PLAN_PAGES.filter((p) => p.variantOf);

/** Adresy opublikowane (każdy ma komplet tekstów w pl-plany). */
export const PUBLISHED_PLAN_SLUGS: readonly string[] = PLAN_PAGES.map((p) => p.slug);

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
  /** other /plany pages for the same distance (base plan and sibling variants), without the page itself */
  relatedPlanSlugs: string[];
}

/** Onward links for /plany/<slug>: up to 6 goal pages evenly spread over the goals of the same distance, and the pace table. */
export function planSeeAlso(slug: string): PlanSeeAlso {
  const spec = getPlanPage(slug);
  if (!spec) return { goalSlugs: [], tableSlug: null, relatedPlanSlugs: [] };
  const sameDistance = (km: number) => Math.abs(km - spec.distanceKm) < 0.01; // 15 km shares the "10k" generator kind but not its goal pages
  const goals = RACE_TARGETS.filter((r) => sameDistance(r.distanceKm)).sort((a, b) => a.targetSeconds - b.targetSeconds);
  const max = PLAN_SEE_ALSO_MAX_GOALS;
  const picked =
    goals.length <= max ? goals : Array.from({ length: max }, (_, i) => goals[Math.round((i * (goals.length - 1)) / (max - 1))] as (typeof goals)[number]);
  const sameDistancePlans = PLAN_PAGES.filter((p) => sameDistance(p.distanceKm) && p.slug !== slug);
  // A distance without sibling plans (15 km) points at the two nearest base plans instead.
  const related = sameDistancePlans.length > 0 ? sameDistancePlans : [...BASE_PLAN_PAGES].filter((p) => p.slug !== slug).sort((a, b) => Math.abs(a.distanceKm - spec.distanceKm) - Math.abs(b.distanceKm - spec.distanceKm)).slice(0, 2);
  return { goalSlugs: picked.map((g) => g.slug), tableSlug: [slug, spec.variantOf].find((s) => s && paceTableBySlug(s)) ?? null,
    relatedPlanSlugs: related.map((p) => p.slug),
  };
}
