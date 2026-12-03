// Filtered .ics feeds of the race catalogue (#436): one feed per city and per headline distance.
// Pure helpers over `CatalogRace`; the generator itself stays `racesToIcs` (race-ics.ts).

import type { CatalogRace } from "./race-catalog";
import { upcomingRaces } from "./race-catalog";

export type RaceFeedKind = "city" | "distance";
export interface RaceFeed {
  kind: RaceFeedKind;
  /** URL segment: `/starty/kalendarz/<slug>.ics` */
  slug: string;
  label: string;
  /** upcoming races in the feed */
  count: number;
}

/** Distances that get a feed. A race matches when any of its distances is within 0.1 km. */
export const RACE_FEED_DISTANCES: readonly { slug: string; label: string; km: number }[] = [
  { slug: "5-km", label: "5 km", km: 5 },
  { slug: "10-km", label: "10 km", km: 10 },
  { slug: "polmaraton", label: "półmaraton", km: 21.0975 },
  { slug: "maraton", label: "maraton", km: 42.195 },
];

const DISTANCE_TOLERANCE_KM = 0.1;

/** City name → ASCII slug ("Łódź" → "lodz", "Zielona Góra" → "zielona-gora"); "" for names without letters or digits. */
export function raceCitySlug(city: string): string {
  return city
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function matchesDistance(race: CatalogRace, km: number): boolean {
  return race.distancesKm.some((d) => Math.abs(d - km) <= DISTANCE_TOLERANCE_KM);
}

/** Feeds that currently contain at least one upcoming race: distances first (fixed order), then cities A–Z. */
export function raceFeeds(races: readonly CatalogRace[], today: string): RaceFeed[] {
  const upcoming = upcomingRaces(races, today);
  const feeds: RaceFeed[] = [];
  for (const d of RACE_FEED_DISTANCES) {
    const count = upcoming.filter((r) => matchesDistance(r, d.km)).length;
    if (count > 0) feeds.push({ kind: "distance", slug: d.slug, label: d.label, count });
  }
  const cities = new Map<string, { label: string; count: number }>();
  for (const r of upcoming) {
    const slug = raceCitySlug(r.city);
    if (!slug) continue;
    const entry = cities.get(slug);
    if (entry) entry.count += 1;
    else cities.set(slug, { label: r.city, count: 1 });
  }
  const cityFeeds = [...cities].map(([slug, v]): RaceFeed => ({ kind: "city", slug, label: v.label, count: v.count }));
  cityFeeds.sort((a, b) => a.label.localeCompare(b.label, "pl"));
  return [...feeds, ...cityFeeds];
}

/** Races for one feed slug (distance slugs win over city slugs); `null` when the slug is unknown or has no upcoming race. */
export function racesForFeed(races: readonly CatalogRace[], slug: string, today: string): { feed: RaceFeed; races: CatalogRace[] } | null {
  const feed = raceFeeds(races, today).find((f) => f.slug === slug);
  if (!feed) return null;
  const upcoming = upcomingRaces(races, today);
  const filtered =
    feed.kind === "distance"
      ? upcoming.filter((r) => matchesDistance(r, RACE_FEED_DISTANCES.find((d) => d.slug === slug)!.km))
      : upcoming.filter((r) => raceCitySlug(r.city) === slug);
  return { feed, races: filtered };
}
