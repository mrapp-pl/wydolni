// Eksport dziennika treningów do CSV (otwiera się w Excelu i Arkuszach Google).
// Polski Excel: separator „;”, przecinek dziesiętny, BOM UTF-8 (inaczej psuje polskie znaki).
// Pola tekstowe chronimy przed wstrzyknięciem formuły (=, +, -, @) — notatki to dane od użytkownika.

import { activityRate } from "./activity-format";
import { activityClimbPerKm } from "./climb";
import { formatDuration } from "./time";

/** Minimum potrzebne do eksportu (ActivityRow z warstwy danych ma te pola). */
export interface CsvActivity {
  local_date: string;
  started_at: string;
  sport: string;
  title: string | null;
  distance_m: number | null;
  duration_s: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  /** średnia kadencja (kroki/min) i moc (W), gdy znane (#2237); stare wywołania bez pól dają puste komórki */
  avg_cadence?: number | null;
  avg_power?: number | null;
  elevation_gain_m: number | null;
  rpe: number | null;
  notes: string | null;
  /** para butów; nazwę daje `ActivitiesCsvOptions.shoeName` (#2247) */
  shoe_id?: string | null;
  /** źródło wiersza; dane ze Stravy nie trafiają do eksportu (zasada cache ≤ 7 dni) */
  source?: string;
}

export const CSV_HEADER = [
  "data",
  "start (UTC)",
  "rodzaj",
  "nazwa",
  "dystans (km)",
  "czas",
  "tempo (min/km)",
  "tętno śr.",
  "tętno maks.",
  "kadencja (kroki/min)",
  "moc śr. (W)",
  "przewyższenie (m)",
  "przewyższenie (m/km)",
  "RPE",
  "notatki",
  "buty",
] as const;

const SEPARATOR = ";";

/** Liczba z przecinkiem dziesiętnym; pusta dla brakującej albo nieskończonej wartości. */
function num(value: number | null | undefined, digits: number): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "";
  return value.toFixed(digits).replace(".", ",");
}

/** Pole tekstowe: neutralizacja formuł, cytowanie gdy zawiera ; " lub nowy wiersz. */
export function csvText(value: string | null | undefined): string {
  if (!value) return "";
  let text = value.replace(/\r\n?/g, "\n");
  if (/^[=+\-@\t\n]/.test(text)) text = `'${text}`;
  return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export interface ActivitiesCsvOptions {
  /** id pary → nazwa do kolumny „buty”; null = nieznana para (pusta komórka) */
  shoeName?: (id: string) => string | null;
}

/** CSV z listą aktywności, od najstarszej do najnowszej. Zwraca tekst z BOM-em na początku. */
export function activitiesToCsv(rows: readonly CsvActivity[], options: ActivitiesCsvOptions = {}): string {
  const sorted = rows
    .filter((r) => r.source !== "strava")
    .slice()
    .sort((a, b) => a.started_at.localeCompare(b.started_at));
  const lines = [CSV_HEADER.join(SEPARATOR)];
  for (const r of sorted) {
    const km = r.distance_m !== null && Number.isFinite(r.distance_m) ? r.distance_m / 1000 : null;
    // min/km only where people use it: a ride has a speed and a swim a pace per 100 m, so their cell stays empty
    const rate = activityRate(r.sport, r.duration_s, r.distance_m);
    lines.push(
      [
        r.local_date,
        r.started_at,
        csvText(r.sport),
        csvText(r.title),
        num(km, 2),
        r.duration_s !== null && r.duration_s >= 0 && Number.isFinite(r.duration_s) ? formatDuration(r.duration_s) : "",
        rate?.kind === "pace" ? rate.text : "",
        num(r.avg_hr, 0),
        num(r.max_hr, 0),
        num(r.avg_cadence, 0),
        num(r.avg_power, 0),
        num(r.elevation_gain_m, 0),
        // the number from the run detail (#2229): empty on a treadmill, without recorded height or distance
        num(activityClimbPerKm(r), 0),
        num(r.rpe, 0),
        csvText(r.notes),
        csvText(r.shoe_id ? options.shoeName?.(r.shoe_id) : null),
      ].join(SEPARATOR),
    );
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}
