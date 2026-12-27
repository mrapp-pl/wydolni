// The Strava account archive ("Download your data": Settings → My Account → Download or delete your account).
// Owner decision of 21.12.2026: files from the user's OWN archive are the user's own files (saved with source fit/gpx),
// not Strava API data — nothing here talks to Strava. `activities.csv` in the archive maps each activity file to the
// name and type the user gave it on Strava, so imported workouts keep their titles. Pure; no I/O.

import type { ActivitySport } from "./activity-model";
import { isRunLike } from "./activity-model";
import type { ZipEntry } from "./activity-zip";
import { detectDelimiter, norm, splitRows } from "./csv-util";
import { sportFromKey } from "./sport-map";

/** One row of `activities.csv` that points at an activity file. */
export interface StravaActivityMeta {
  id: string | null;
  /** as written in the export (e.g. "Dec 1, 2026, 7:00:00 AM"); informative only */
  date: string | null;
  name: string | null;
  type: string | null;
  /** `type` mapped to our sport; null when unknown */
  sport: ActivitySport | null;
  /** path inside the archive, as in the CSV ("activities/123.fit.gz") */
  filename: string;
}

/** Activity names longer than this are cut (Strava allows long titles; the journal shows one line). */
export const STRAVA_TITLE_MAX = 200;

// Strava writes the CSV headers in English; localised archives use translated headers (aliases are normalised by `norm`).
const HEADERS = {
  id: ["activity id", "identyfikator aktywnosci", "id aktywnosci"],
  date: ["activity date", "data aktywnosci"],
  name: ["activity name", "nazwa aktywnosci"],
  type: ["activity type", "typ aktywnosci", "rodzaj aktywnosci"],
  filename: ["filename", "file name", "nazwa pliku", "plik"],
} as const;

// Strava activity types (display names, as in the CSV) → our sport. Anything else falls back to the shared table.
const STRAVA_TYPES: Readonly<Record<string, ActivitySport>> = {
  run: "run",
  "trail run": "trail_run",
  "virtual run": "treadmill",
  walk: "walk",
  hike: "hike",
  ride: "ride",
  "virtual ride": "ride",
  "e bike ride": "ride",
  "mountain bike ride": "ride",
  "e mountain bike ride": "ride",
  "gravel ride": "ride",
  swim: "swim",
  "weight training": "strength",
  bieg: "run",
  "bieg terenowy": "trail_run",
  "bieg wirtualny": "treadmill",
  spacer: "walk",
  wedrowka: "hike",
  "jazda rowerem": "ride",
  "jazda na rowerze": "ride",
  "wirtualna jazda": "ride",
  plywanie: "swim",
  "trening silowy": "strength",
};

/** Strava activity type → our sport; null when we do not know it (the file's own sport is kept then). */
export function stravaSport(type: string | null | undefined): ActivitySport | null {
  if (!type?.trim()) return null;
  const key = norm(type);
  if (Object.hasOwn(STRAVA_TYPES, key)) return STRAVA_TYPES[key]!;
  const shared = sportFromKey(type);
  return shared === "other" ? null : shared;
}

/** Key that ties a CSV row to an archive entry: the base name without `.gz`, lower case ("123.fit"). */
export function stravaFileKey(path: string): string {
  const base = path.trim().replace(/\\/g, "/").split("/").pop() ?? "";
  return base.replace(/\.gz$/i, "").toLowerCase();
}

// Strava translates the headers to the account language but keeps the column order: id, date, name, type, description…
const FIXED_ORDER = { id: 0, date: 1, name: 2, type: 3 } as const;

/** True when the rows look like Strava's own layout: numeric activity ids first and the file name well after the type. */
function hasStravaLayout(body: readonly (readonly string[])[], fileCol: number): boolean {
  if (fileCol <= FIXED_ORDER.type) return false;
  const rows = body.filter((row) => FILE_CELL.test((row[fileCol] ?? "").trim()));
  return rows.length > 0 && rows.every((row) => /^\d+$/.test((row[FIXED_ORDER.id] ?? "").trim()));
}

const FILE_CELL = /^(?:\.\/)?(?:[^/]+\/)*[^/]+\.(?:fit|gpx|tcx)(?:\.gz)?$/i;

function columnIndex(header: readonly string[], aliases: readonly string[]): number {
  const keys = header.map(norm);
  // the export repeats some headers (e.g. "Distance"); the first one is the summary column
  return keys.findIndex((k) => aliases.includes(k));
}

/**
 * Parses `activities.csv`. Returns rows that name an activity file (manual entries have none), keyed by `stravaFileKey`.
 * Tolerates quoted commas and line breaks in names and descriptions; when the filename header is not recognised
 * (a language we do not know), the column whose cells look like "activities/123.fit.gz" is used, and the other columns
 * are read by Strava's fixed order (when the name header is unknown too and the rows match that layout).
 */
export function parseStravaActivitiesCsv(text: string): Map<string, StravaActivityMeta> {
  const out = new Map<string, StravaActivityMeta>();
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.slice(0, clean.search(/\r?\n|$/));
  const rows = splitRows(clean, detectDelimiter(firstLine));
  const header = rows[0];
  if (!header) return out;
  const body = rows.slice(1);
  let fileCol = columnIndex(header, HEADERS.filename);
  if (fileCol < 0) {
    let best = 0;
    for (let c = 0; c < header.length; c++) {
      const hits = body.reduce((n, row) => n + (FILE_CELL.test((row[c] ?? "").trim()) ? 1 : 0), 0);
      if (hits > best) [best, fileCol] = [hits, c];
    }
  }
  if (fileCol < 0) return out;
  const named = {
    id: columnIndex(header, HEADERS.id),
    date: columnIndex(header, HEADERS.date),
    name: columnIndex(header, HEADERS.name),
    type: columnIndex(header, HEADERS.type),
  };
  const byOrder = named.name < 0 && hasStravaLayout(body, fileCol);
  const col = byOrder
    ? {
        id: named.id < 0 ? FIXED_ORDER.id : named.id,
        date: named.date < 0 ? FIXED_ORDER.date : named.date,
        name: FIXED_ORDER.name,
        type: named.type < 0 ? FIXED_ORDER.type : named.type,
      }
    : named;
  const cell = (row: readonly string[], i: number): string | null => {
    const v = i < 0 ? "" : (row[i] ?? "").trim();
    return v === "" ? null : v;
  };
  for (const row of body) {
    const filename = cell(row, fileCol);
    if (!filename || !FILE_CELL.test(filename)) continue;
    const type = cell(row, col.type);
    const name = cell(row, col.name);
    out.set(stravaFileKey(filename), {
      id: cell(row, col.id),
      date: cell(row, col.date),
      name: name === null ? null : name.replace(/\s+/g, " ").slice(0, STRAVA_TITLE_MAX).trim(),
      type,
      sport: stravaSport(type),
      filename,
    });
  }
  return out;
}

/** `activities.csv` of a Strava archive: at the root or in the archive's single top folder. */
export function findStravaActivitiesCsv(entries: readonly ZipEntry[]): ZipEntry | null {
  for (const entry of entries) {
    const segments = entry.name.replace(/\\/g, "/").split("/");
    if (segments.length > 2 || segments.includes("..") || segments.includes("__MACOSX")) continue;
    if (segments[segments.length - 1]!.toLowerCase() === "activities.csv" && !entry.isDirectory) return entry;
  }
  return null;
}

/**
 * Title and sport of an imported file with the row of the account archive applied (Strava, or Garmin's activity list —
 * same rules): the name given there replaces the file's (or the
 * missing) title; the Strava type replaces the file's sport, except a plain "Run" does not undo a more precise run
 * kind read from the device (treadmill, trail).
 */
export function applyStravaMeta<T extends { title: string | null; sport: ActivitySport }>(activity: T, meta: Pick<StravaActivityMeta, "name" | "sport"> | null | undefined): T {
  if (!meta) return activity;
  const title = meta.name ?? activity.title;
  let sport = activity.sport;
  if (meta.sport && !(meta.sport === "run" && isRunLike(activity.sport) && activity.sport !== "walk" && activity.sport !== "hike")) sport = meta.sport;
  return { ...activity, title, sport };
}
