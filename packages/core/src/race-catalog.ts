// Wspólny katalog startów biegowych (#166): pliki `content/starty/*.json` — tylko publiczne fakty o zawodach,
// każdy start ze stroną organizatora jako źródłem i datą sprawdzenia. Czyste funkcje: bez I/O i UI.
// Nic nie kopiujemy z cudzych baz; brak danych osobowych (nazwa zawodów, miasto, dystanse, link).

import { round1 } from "./round";
import { isIsoDate } from "./calendar";
import { parseClockTime } from "./race-day";
import { normalizeSearchText } from "./search-text";

export type CatalogRace = {
  /** Unikalny slug, np. `polmaraton-przyklad-2027`. */
  id: string;
  name: string;
  city: string;
  /** Dzień startu `YYYY-MM-DD`. */
  date: string;
  /** Dystanse w km (np. 21.0975, 10). */
  distancesKm: readonly number[];
  /** Strona organizatora (https) — źródło danych i zapisów. */
  sourceUrl: string;
  /** Dzień, w którym ktoś porównał dane ze stroną organizatora `YYYY-MM-DD`. */
  checkedAt: string;
  /** Otwarcie zapisów potwierdzone u organizatora (opcjonalne): dzień `YYYY-MM-DD` i godzina `HH:MM` (Europe/Warsaw). */
  registrationOpens?: { date: string; time?: string };
  /** Limit czasu na trasie w minutach (opcjonalny, wg organizatora). */
  timeLimitMinutes?: number;
  /** Nawierzchnia trasy (opcjonalna). */
  surface?: RaceSurface;
  /** Profil trasy (opcjonalny). */
  profile?: RaceProfile;
  /** Krótka uwaga o trasie (opcjonalna, bez adresów i danych kontaktowych). */
  courseNote?: string;
};

export const RACE_SURFACES = ["road", "trail", "mixed"] as const;
export const RACE_PROFILES = ["flat", "rolling", "hilly"] as const;
export type RaceSurface = (typeof RACE_SURFACES)[number];
export type RaceProfile = (typeof RACE_PROFILES)[number];
const MAX_NOTE = 280;
const MAX_TIME_LIMIT_MIN = 60 * 48;
const URL_LIKE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:pl|com|eu|org|net)\b/i;

export type RaceParseResult = { ok: true; race: CatalogRace } | { ok: false; errors: string[] };

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /\S+@\S+\.\S+/;
const PHONE = /(?:\+?\d[\s-]?){9,}/;
const MAX_TEXT = 120;
const MAX_DISTANCE_KM = 250;

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function text(value: unknown, field: string, errors: string[]): string {
  if (typeof value !== "string" || !value.trim()) {
    errors.push(`${field}: wymagany niepusty tekst`);
    return "";
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_TEXT) errors.push(`${field}: za długie (max ${MAX_TEXT} znaków)`);
  if (EMAIL.test(trimmed) || PHONE.test(trimmed)) errors.push(`${field}: bez danych kontaktowych (e-mail, telefon)`);
  return trimmed;
}

/** Wczytuje i sprawdza jeden wpis (np. po `JSON.parse` pliku z `content/starty`). Dane z zewnątrz → `unknown`. */
export function parseCatalogRace(input: unknown): RaceParseResult {
  const errors: string[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: ["wpis musi być obiektem"] };
  }
  const raw = input as Record<string, unknown>;
  const id = text(raw.id, "id", errors);
  if (id && !ID.test(id)) errors.push("id: tylko a-z, 0-9 i „-”");
  const name = text(raw.name, "name", errors);
  const city = text(raw.city, "city", errors);
  const date = typeof raw.date === "string" ? raw.date : "";
  if (!isIsoDate(date)) errors.push("date: wymagany istniejący dzień YYYY-MM-DD");
  const checkedAt = typeof raw.checkedAt === "string" ? raw.checkedAt : "";
  if (!isIsoDate(checkedAt)) errors.push("checkedAt: wymagany istniejący dzień YYYY-MM-DD");
  const sourceUrl = typeof raw.sourceUrl === "string" ? raw.sourceUrl.trim() : "";
  if (!isHttpsUrl(sourceUrl)) errors.push("sourceUrl: wymagany adres https strony organizatora");

  const distancesKm: number[] = [];
  if (!Array.isArray(raw.distancesKm) || raw.distancesKm.length === 0) {
    errors.push("distancesKm: wymagana niepusta lista dystansów w km");
  } else {
    for (const d of raw.distancesKm) {
      if (typeof d !== "number" || !Number.isFinite(d) || d <= 0 || d > MAX_DISTANCE_KM) {
        errors.push(`distancesKm: dystans musi być liczbą z zakresu (0, ${MAX_DISTANCE_KM}] km`);
      } else {
        distancesKm.push(d);
      }
    }
    if (new Set(distancesKm).size !== distancesKm.length) errors.push("distancesKm: duplikat dystansu");
  }
  if (isIsoDate(date) && isIsoDate(checkedAt) && checkedAt > date) {
    errors.push("checkedAt: data sprawdzenia nie może być późniejsza niż dzień startu");
  }
  let registrationOpens: CatalogRace["registrationOpens"];
  if (raw.registrationOpens !== undefined) {
    const r = raw.registrationOpens;
    const od = typeof r === "object" && r !== null && !Array.isArray(r) ? (r as Record<string, unknown>) : null;
    const rDate = od && typeof od.date === "string" ? od.date : "";
    const rTime = od?.time;
    if (!isIsoDate(rDate)) {
      errors.push("registrationOpens.date: wymagany istniejący dzień YYYY-MM-DD");
    } else if (isIsoDate(date) && rDate >= date) {
      errors.push("registrationOpens.date: zapisy muszą się otwierać przed dniem startu");
    } else if (rTime !== undefined && (typeof rTime !== "string" || parseClockTime(rTime) === null)) {
      errors.push("registrationOpens.time: godzina w formacie HH:MM");
    } else {
      registrationOpens = typeof rTime === "string" ? { date: rDate, time: rTime.trim() } : { date: rDate };
    }
  }
  let timeLimitMinutes: number | undefined;
  if (raw.timeLimitMinutes !== undefined) {
    const v = raw.timeLimitMinutes;
    if (typeof v !== "number" || !Number.isInteger(v) || v <= 0 || v > MAX_TIME_LIMIT_MIN) {
      errors.push(`timeLimitMinutes: liczba całkowita minut z zakresu 1–${MAX_TIME_LIMIT_MIN}`);
    } else {
      timeLimitMinutes = v;
    }
  }
  let surface: RaceSurface | undefined;
  if (raw.surface !== undefined) {
    if (typeof raw.surface === "string" && (RACE_SURFACES as readonly string[]).includes(raw.surface)) surface = raw.surface as RaceSurface;
    else errors.push(`surface: jedna z wartości ${RACE_SURFACES.join(", ")}`);
  }
  let profile: RaceProfile | undefined;
  if (raw.profile !== undefined) {
    if (typeof raw.profile === "string" && (RACE_PROFILES as readonly string[]).includes(raw.profile)) profile = raw.profile as RaceProfile;
    else errors.push(`profile: jedna z wartości ${RACE_PROFILES.join(", ")}`);
  }
  let courseNote: string | undefined;
  if (raw.courseNote !== undefined) {
    const v = typeof raw.courseNote === "string" ? raw.courseNote.trim() : "";
    if (!v) errors.push("courseNote: niepusty tekst albo pomiń pole");
    else if (v.length > MAX_NOTE) errors.push(`courseNote: za długie (max ${MAX_NOTE} znaków)`);
    else if (URL_LIKE.test(v)) errors.push("courseNote: bez adresów internetowych");
    else if (EMAIL.test(v) || PHONE.test(v)) errors.push("courseNote: bez danych kontaktowych (e-mail, telefon)");
    else courseNote = v;
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    race: {
      id, name, city, date, distancesKm, sourceUrl, checkedAt,
      ...(registrationOpens ? { registrationOpens } : {}),
      ...(timeLimitMinutes !== undefined ? { timeLimitMinutes } : {}),
      ...(surface ? { surface } : {}),
      ...(profile ? { profile } : {}),
      ...(courseNote ? { courseNote } : {}),
    },
  };
}

/** Błędy całego katalogu: każdy wpis osobno + duplikaty id. `files` = pary (nazwa pliku, zawartość). */
export function validateRaceCatalog(files: readonly { file: string; data: unknown }[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const { file, data } of files) {
    const result = parseCatalogRace(data);
    if (!result.ok) {
      errors.push(...result.errors.map((e) => `${file}: ${e}`));
      continue;
    }
    if (seen.has(result.race.id)) errors.push(`${file}: duplikat id „${result.race.id}”`);
    seen.add(result.race.id);
    if (file.replace(/\.json$/, "") !== result.race.id) errors.push(`${file}: nazwa pliku musi być równa id`);
  }
  return errors;
}

/** Przyszłe i dzisiejsze starty, od najbliższego (przy tej samej dacie wg nazwy). `today` = `YYYY-MM-DD` liczone lokalnie. */
export function upcomingRaces(races: readonly CatalogRace[], today: string): CatalogRace[] {
  return races.filter((r) => r.date >= today).sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name, "pl") : a.date < b.date ? -1 : 1));
}

/** Max "similar races" links on a race page. */
export const SIMILAR_RACES_MAX = 3;

/**
 * Upcoming indexable races most like `race`, for a "See also" block: same city first, then shared distances
 * (more shared first), then the closer date. Ties break by date, then id, so the order is stable. `race` itself,
 * past and stale races are never returned; races sharing neither city nor a distance are not "similar".
 */
export function similarRaces(race: CatalogRace, all: readonly CatalogRace[], today: string, limit = SIMILAR_RACES_MAX): CatalogRace[] {
  const gap = (r: CatalogRace) => Math.abs(dayNumber(r.date) - dayNumber(race.date));
  return all
    .filter((r) => r.id !== race.id && isRaceIndexable(r, today))
    .map((r) => ({ r, sameCity: r.city === race.city, shared: r.distancesKm.filter((d) => race.distancesKm.includes(d)).length }))
    .filter((x) => x.sameCity || x.shared > 0)
    .sort((a, b) => Number(b.sameCity) - Number(a.sameCity) || b.shared - a.shared || gap(a.r) - gap(b.r) || a.r.date.localeCompare(b.r.date) || a.r.id.localeCompare(b.r.id))
    .slice(0, Math.max(0, limit))
    .map((x) => x.r);
}

/**
 * "See also" list for a race page that never stays thin: `similarRaces` first, then — when fewer than `limit` — the
 * remaining upcoming indexable races closest in date (ties by date, then id), so a page links to up to `limit`
 * siblings whenever the catalog has that many. Stable order; `race` itself is never returned.
 */
export function relatedRaces(race: CatalogRace, all: readonly CatalogRace[], today: string, limit = SIMILAR_RACES_MAX): CatalogRace[] {
  const max = Math.max(0, limit);
  const picked = similarRaces(race, all, today, max);
  if (picked.length >= max) return picked;
  const taken = new Set(picked.map((r) => r.id));
  const gap = (r: CatalogRace) => Math.abs(dayNumber(r.date) - dayNumber(race.date));
  const filler = all
    .filter((r) => r.id !== race.id && !taken.has(r.id) && isRaceIndexable(r, today))
    .sort((a, b) => gap(a) - gap(b) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return [...picked, ...filler.slice(0, max - picked.length)];
}

/** Starty jednego miesiąca kalendarzowego: `month` = `YYYY-MM`. */
export type RaceMonthGroup = { month: string; races: CatalogRace[] };

/** Grupuje starty wg miesiąca daty startu, w kolejności wejścia (lista ma być już posortowana, np. `upcomingRaces`); pusta lista → []. */
export function groupRacesByMonth(races: readonly CatalogRace[]): RaceMonthGroup[] {
  const groups: RaceMonthGroup[] = [];
  for (const race of races) {
    const month = race.date.slice(0, 7);
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.races.push(race);
    else groups.push({ month, races: [race] });
  }
  return groups;
}

function dayNumber(day: string): number {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Dane są „nieświeże”, gdy od sprawdzenia minęło więcej niż `maxAgeDays` dni (domyślnie 90) przed dniem `today`. */
export function isStaleRace(race: CatalogRace, today: string, maxAgeDays = 90): boolean {
  return dayNumber(today) - dayNumber(race.checkedAt) > maxAgeDays;
}

/** Ids of upcoming races whose data is stale on `today` (see `isStaleRace`); past races are not flagged. `today` is a parameter, never read from the clock. */
export function staleUpcomingRaceIds(races: readonly CatalogRace[], today: string, maxAgeDays = 90): string[] {
  return upcomingRaces(races, today)
    .filter((r) => isStaleRace(r, today, maxAgeDays))
    .map((r) => r.id);
}

/** Etykieta dystansu: „półmaraton”, „maraton”, a inne w km z przecinkiem (10 → „10 km”, 7.5 → „7,5 km”). */
export function raceDistanceLabel(km: number): string {
  if (Math.abs(km - 21.0975) < 0.01) return "półmaraton";
  if (Math.abs(km - 42.195) < 0.01) return "maraton";
  const rounded = round1(km);
  return `${String(rounded).replace(".", ",")} km`;
}

/** Start po `id` (adres `/starty/[slug]`); null, gdy takiego nie ma. */
export function raceById(races: readonly CatalogRace[], id: string): CatalogRace | null {
  return races.find((r) => r.id === id) ?? null;
}

/** Strona startu trafia do wyszukiwarki, gdy start jeszcze się nie odbył, a dane sprawdzono nie dawniej niż 90 dni temu. */
export function isRaceIndexable(race: CatalogRace, today: string): boolean {
  return race.date >= today && !isStaleRace(race, today);
}

/**
 * Dane strukturalne schema.org/SportsEvent: tylko publiczne fakty z katalogu (bez cen, ocen i danych kontaktowych).
 * Zwraca `null` dla startu, który już się odbył, albo danych starszych niż 90 dni (jak `isRaceIndexable`).
 */
export function raceEventJsonLd(race: CatalogRace, pageUrl: string, today: string): Record<string, unknown> | null {
  if (!isRaceIndexable(race, today)) return null;
  return {
    "@type": "SportsEvent",
    name: race.name,
    startDate: race.date,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: race.city, address: { "@type": "PostalAddress", addressLocality: race.city, addressCountry: "PL" } },
    description: `Dystanse: ${race.distancesKm.map(raceDistanceLabel).join(", ")}. Dane sprawdzone ${race.checkedAt} na stronie organizatora.`,
    url: pageUrl,
    sameAs: race.sourceUrl,
  };
}

/** Ile dni zostało do startu: 0 = dziś, ujemne = start już się odbył. Dni kalendarzowe (bez godzin), `today` = `YYYY-MM-DD` liczone lokalnie. */
export function daysUntilRace(race: CatalogRace, today: string): number {
  return dayNumber(race.date) - dayNumber(today);
}

/** Starty z datą w przedziale `from`–`to` (włącznie, `YYYY-MM-DD`), od najbliższego; przy tej samej dacie wg nazwy. */
export function racesBetween(races: readonly CatalogRace[], from: string, to: string): CatalogRace[] {
  return races.filter((r) => r.date >= from && r.date <= to).sort((a, b) => (a.date === b.date ? a.name.localeCompare(b.name, "pl") : a.date < b.date ? -1 : 1));
}

/**
 * Okno „biegów noworocznych” (1–10 stycznia): bieżący rok do 10.01 włącznie, potem następny.
 * `today` = `YYYY-MM-DD` liczone lokalnie.
 */
export function newYearWindow(today: string): { from: string; to: string; year: number } {
  const year = Number(today.slice(0, 4));
  const y = today <= `${year}-01-10` ? year : year + 1;
  return { from: `${y}-01-01`, to: `${y}-01-10`, year: y };
}

/** Noworoczne starty z katalogu: tylko z datą sprawdzoną nie dawniej niż 90 dni temu (potwierdzoną u organizatora). */
export function newYearRaces(races: readonly CatalogRace[], today: string): { year: number; races: CatalogRace[] } {
  const { from, to, year } = newYearWindow(today);
  return { year, races: racesBetween(races, from, to).filter((r) => !isStaleRace(r, today)) };
}

/** Seasonal race lists (peak-demand dates). One entry per season; `from`/`to` are `MM-DD`, inclusive. */
export const RACE_SEASONS = [
  { id: "majowka", from: "05-01", to: "05-03" },
  { id: "11-listopada", from: "11-10", to: "11-11" },
] as const;

export type RaceSeasonId = (typeof RACE_SEASONS)[number]["id"];

/**
 * Date window of a season: the current year until the last day of the window (inclusive), then the next year.
 * `today` = `YYYY-MM-DD` computed locally.
 */
export function raceSeasonWindow(id: RaceSeasonId, today: string): { from: string; to: string; year: number } {
  const season = RACE_SEASONS.find((s) => s.id === id);
  if (!season) throw new Error(`Unknown race season: ${id}`);
  const year = Number(today.slice(0, 4));
  const y = today <= `${year}-${season.to}` ? year : year + 1;
  return { from: `${y}-${season.from}`, to: `${y}-${season.to}`, year: y };
}

/** Races of a season: only those whose date was checked at the organizer no more than 90 days ago. */
export function raceSeasonRaces(races: readonly CatalogRace[], id: RaceSeasonId, today: string): { year: number; races: CatalogRace[] } {
  const { from, to, year } = raceSeasonWindow(id, today);
  return { year, races: racesBetween(races, from, to).filter((r) => !isStaleRace(r, today)) };
}

/** Distance chips on /starty: a race matches a chip when any of its distances falls inside `[min, max]` km. */
export const RACE_DISTANCE_FILTERS = [
  { km: 5, min: 4, max: 7 },
  { km: 10, min: 8, max: 15 },
  { km: 21, min: 20, max: 22 },
  { km: 42, min: 42, max: 43 },
] as const;
export type RaceDistanceFilterKm = (typeof RACE_DISTANCE_FILTERS)[number]["km"];

/** Text matched by the /starty filter: name and city, normalised (lowercase, no diacritics). */
export function raceFilterHaystack(race: Pick<CatalogRace, "name" | "city">): string {
  return normalizeSearchText(`${race.name} ${race.city}`);
}

/** Ids of the races that match every word of `query` (diacritic-insensitive) and the chosen distance chip (null = any). */
export function filterRaceIds(
  races: readonly Pick<CatalogRace, "id" | "name" | "city" | "distancesKm">[],
  query: string,
  distanceKm: RaceDistanceFilterKm | null,
): string[] {
  const words = normalizeSearchText(query).split(" ").filter(Boolean);
  const range = distanceKm === null ? null : RACE_DISTANCE_FILTERS.find((f) => f.km === distanceKm);
  return races
    .filter((r) => {
      const hay = raceFilterHaystack(r);
      if (!words.every((w) => hay.includes(w))) return false;
      return !range || r.distancesKm.some((d) => d >= range.min && d <= range.max);
    })
    .map((r) => r.id);
}
