// Race history as CSV (issue #2191): one row per race with its result, for Excel / Google Sheets.
// Same Polish-Excel conventions as activity-csv.ts (";" separator, decimal comma, UTF-8 BOM, formula-safe text).
// Only the signed-in user's own races; nothing public. Import: "@wydolni/core/race-results-csv".
import { csvText } from "./activity-csv";
import { formatDuration, formatPace, paceFrom } from "./time";

export interface CsvRace {
  id: string;
  name: string;
  race_date: string;
  distance_m: number;
  goal_time_s: number | null;
  priority: string;
  status: string;
  location: string | null;
  notes: string | null;
}

export interface CsvRaceResult {
  race_id: string;
  official_time_s: number;
  place_overall: number | null;
  place_category: number | null;
  category: string | null;
  lessons: string | null;
}

export const RACE_RESULTS_CSV_HEADER = [
  "data",
  "nazwa",
  "miejscowość",
  "dystans (km)",
  "priorytet",
  "status",
  "cel",
  "czas oficjalny",
  "tempo (min/km)",
  "miejsce open",
  "miejsce w kategorii",
  "kategoria",
  "notatki",
  "wnioski",
] as const;

const SEPARATOR = ";";
/** Kilometres with up to 3 decimals, trailing zeros trimmed, decimal comma: 42195 → "42,195", 10000 → "10". */
const km = (m: number) => (Number.isFinite(m) && m > 0 ? String(Math.round(m) / 1000).replace(".", ",") : "");
/** Status in Polish (the file is for people, not for re-import). */
const STATUS: Record<string, string> = { planned: "zaplanowany", finished: "ukończony", dns: "nie wystartowałem", dnf: "nie ukończyłem" };
const time = (s: number | null) => (s !== null && Number.isFinite(s) && s > 0 ? formatDuration(s) : "");
const int = (v: number | null) => (v !== null && Number.isFinite(v) ? String(Math.round(v)) : "");

/**
 * CSV of all races, oldest first: planned and unfinished races too (status in its own column, empty result columns),
 * so the file is the whole race history. Pace from the official time and the race distance. Text with a UTF-8 BOM.
 */
export function raceResultsCsv(races: readonly CsvRace[], results: readonly CsvRaceResult[]): string {
  const byRace = new Map(results.map((r) => [r.race_id, r]));
  const lines: string[] = [RACE_RESULTS_CSV_HEADER.join(SEPARATOR)];
  for (const race of [...races].sort((a, b) => a.race_date.localeCompare(b.race_date) || a.name.localeCompare(b.name))) {
    const res = byRace.get(race.id) ?? null;
    const distanceKm = race.distance_m > 0 ? race.distance_m / 1000 : null;
    const pace = res && distanceKm ? paceFrom(res.official_time_s, distanceKm) : null;
    lines.push(
      [
        race.race_date,
        csvText(race.name),
        csvText(race.location),
        km(race.distance_m),
        csvText(race.priority),
        csvText(STATUS[race.status] ?? race.status),
        time(race.goal_time_s),
        res ? time(res.official_time_s) : "",
        pace !== null && Number.isFinite(pace) ? formatPace(pace) : "",
        res ? int(res.place_overall) : "",
        res ? int(res.place_category) : "",
        csvText(res?.category ?? null),
        csvText(race.notes),
        csvText(res?.lessons ?? null),
      ].join(SEPARATOR),
    );
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}
