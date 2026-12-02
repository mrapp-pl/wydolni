// Start z katalogu (#166) jako plik .ics (#710): wydarzenie startu i opcjonalnie koniec zapisów / podwyżka ceny.
// Czysta funkcja nad istniejącym generatorem `buildICalendar` (ical.ts) — bez drugiego generatora, bez danych osobowych.

import type { CatalogRace } from "./race-catalog";
import { raceDistanceLabel } from "./race-catalog";
import { buildICalendar, type ICalEvent } from "./ical";
import { parseClockTime } from "./race-day";
import { isIsoDate } from "./calendar";

export interface RaceIcsOptions {
  /** godzina startu "HH:MM" (Europe/Warsaw); brak = wydarzenie całodniowe */
  startTime?: string;
  /** ostatni dzień zapisów "YYYY-MM-DD" (opcjonalnie; musi być przed startem) */
  registrationDeadline?: string;
  /** dzień podwyżki opłaty startowej "YYYY-MM-DD" (opcjonalnie; musi być przed startem) */
  priceRiseDate?: string;
}

/** Orientacyjny czas wydarzenia na starcie [min] zależnie od dystansu: punkty (km → min), między nimi interpolacja liniowa,
 *  poniżej 5 km stałe 90 min, powyżej maratonu dalej z nachyleniem ostatniego odcinka (maks. doba). Zły dystans → 120 min. */
const DURATION_POINTS: readonly (readonly [number, number])[] = [
  [5, 90],
  [10, 120],
  [21.0975, 210],
  [42.195, 390],
];
const FALLBACK_DURATION_MIN = 120;
const MAX_DURATION_MIN = 24 * 60;

export function defaultRaceDurationMin(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return FALLBACK_DURATION_MIN;
  const first = DURATION_POINTS[0]!;
  if (distanceKm <= first[0]) return first[1];
  for (let i = 1; i < DURATION_POINTS.length; i++) {
    const [x0, y0] = DURATION_POINTS[i - 1]!;
    const [x1, y1] = DURATION_POINTS[i]!;
    if (distanceKm <= x1) return Math.round(y0 + ((distanceKm - x0) / (x1 - x0)) * (y1 - y0));
  }
  const [x0, y0] = DURATION_POINTS[DURATION_POINTS.length - 2]!;
  const [x1, y1] = DURATION_POINTS[DURATION_POINTS.length - 1]!;
  return Math.min(MAX_DURATION_MIN, Math.round(y1 + ((distanceKm - x1) * (y1 - y0)) / (x1 - x0)));
}

/** Plik .ics ze startem (i opcjonalnie terminami zapisów). null, gdy data startu albo opcja jest błędna
 *  (zła data, godzina, termin zapisów nie przed startem). UID stały od id startu — ponowny import nie dubluje. */
export function raceToIcs(race: CatalogRace, now: Date, options: RaceIcsOptions = {}): string | null {
  if (!isIsoDate(race.date)) return null;
  if (options.startTime !== undefined && parseClockTime(options.startTime) === null) return null;
  for (const day of [options.registrationDeadline, options.priceRiseDate]) {
    if (day === undefined) continue;
    if (!isIsoDate(day) || day >= race.date) return null;
  }

  const distances = race.distancesKm.map(raceDistanceLabel).join(", ");
  const description = [
    distances ? `Dystanse: ${distances}` : null,
    `Źródło i zapisy: ${race.sourceUrl}`,
    `Dane sprawdzone: ${race.checkedAt}. Zweryfikuj termin u organizatora.`,
  ]
    .filter(Boolean)
    .join("\n");

  const events: ICalEvent[] = [
    {
      uid: `start-${race.id}`,
      summary: race.name,
      date: race.date,
      startTime: options.startTime ?? null,
      durationMin: options.startTime ? defaultRaceDurationMin(Math.max(0, ...race.distancesKm)) : undefined,
      description,
      location: race.city,
      url: race.sourceUrl,
    },
  ];
  const opens = race.registrationOpens;
  if (opens && isIsoDate(opens.date) && opens.date < race.date && (opens.time === undefined || parseClockTime(opens.time) !== null)) {
    events.push({
      uid: `start-${race.id}-zapisy-start`,
      summary: `Zapisy ruszają: ${race.name}`,
      date: opens.date,
      startTime: opens.time ?? null,
      durationMin: opens.time ? 30 : undefined,
      description: `Termin otwarcia zapisów według danych z ${race.checkedAt}. Pule bywają krótkie — sprawdź u organizatora: ${race.sourceUrl}`,
      url: race.sourceUrl,
    });
  }
  if (options.registrationDeadline) {
    events.push({
      uid: `start-${race.id}-zapisy`,
      summary: `Koniec zapisów: ${race.name}`,
      date: options.registrationDeadline,
      description: `Ostatni dzień zapisów według danych z ${race.checkedAt}. Sprawdź u organizatora: ${race.sourceUrl}`,
      url: race.sourceUrl,
    });
  }
  if (options.priceRiseDate) {
    events.push({
      uid: `start-${race.id}-cena`,
      summary: `Podwyżka opłaty: ${race.name}`,
      date: options.priceRiseDate,
      description: `Opłata startowa rośnie według danych z ${race.checkedAt}. Sprawdź u organizatora: ${race.sourceUrl}`,
      url: race.sourceUrl,
    });
  }
  return buildICalendar(events, { now, name: race.name });
}
