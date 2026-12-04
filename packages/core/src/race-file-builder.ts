// Builder for `content/starty/<id>.json` (#856): turns plain form values into a catalogue file that passes
// `parseCatalogRace`, with one message per field. Pure functions: no I/O, no clock (`today` is a parameter).

import { parseCatalogRace, RACE_PROFILES, RACE_SURFACES } from "./race-catalog";

/** Distances offered as checkboxes (km); anything else goes into `otherDistances`. */
export const RACE_FORM_PRESET_DISTANCES = [5, 10, 21.0975, 42.195] as const;

export type RaceFormInput = {
  name: string;
  city: string;
  /** `YYYY-MM-DD`. */
  date: string;
  /** Subset of `RACE_FORM_PRESET_DISTANCES`. */
  presetDistances: readonly number[];
  /** Extra distances in km separated by spaces or semicolons; decimal comma or dot (e.g. `7,5 15`). */
  otherDistances: string;
  sourceUrl: string;
  /** Optional: day registration opens (`YYYY-MM-DD`) and time (`HH:MM`). */
  registrationDate: string;
  registrationTime: string;
  timeLimitMinutes: string;
  surface: string;
  profile: string;
  courseNote: string;
};

export type RaceFormField = keyof RaceFormInput | "distancesKm";

export const EMPTY_RACE_FORM: RaceFormInput = {
  name: "",
  city: "",
  date: "",
  presetDistances: [],
  otherDistances: "",
  sourceUrl: "",
  registrationDate: "",
  registrationTime: "",
  timeLimitMinutes: "",
  surface: "",
  profile: "",
  courseNote: "",
};

export type RaceFileResult =
  | { ok: true; id: string; filename: string; json: string }
  | { ok: false; errors: Partial<Record<RaceFormField, string>> };

const MAX_ID = 80;

/** Lowercase ASCII slug (`a-z0-9` and single hyphens); Polish letters are transliterated. */
export function slugify(text: string): string {
  return text
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Catalogue id from name, city (added when the name does not already contain it) and the year of the race date. */
export function raceSlug(name: string, city: string, date: string): string {
  const year = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 4) : "";
  const base = slugify(name);
  const citySlug = slugify(city);
  const withCity = citySlug && !base.includes(citySlug.slice(0, Math.max(4, citySlug.length - 2))) ? `${base}-${citySlug}` : base;
  const full = [withCity, year].filter(Boolean).join("-");
  return full.slice(0, MAX_ID).replace(/-+$/g, "");
}

/** Parses the free-text distance list; unparseable tokens are returned as `invalid`. */
export function parseOtherDistances(text: string): { km: number[]; invalid: string[] } {
  const km: number[] = [];
  const invalid: string[] = [];
  for (const token of text.split(/[\s;]+/).filter(Boolean)) {
    const n = /^\d+(?:[.,]\d+)?$/.test(token) ? Number(token.replace(",", ".")) : NaN;
    if (Number.isFinite(n)) km.push(n);
    else invalid.push(token);
  }
  return { km, invalid };
}

const FIELD_NAMES: readonly RaceFormField[] = [
  "name", "city", "date", "distancesKm", "sourceUrl", "timeLimitMinutes", "surface", "profile", "courseNote",
];

function fieldOf(message: string): RaceFormField | null {
  const head = message.split(":")[0] ?? "";
  if (head.startsWith("registrationOpens.date")) return "registrationDate";
  if (head.startsWith("registrationOpens.time")) return "registrationTime";
  if (head === "checkedAt") return "date";
  return FIELD_NAMES.find((f) => f === head) ?? null;
}

const trimmed = (v: string) => v.trim();

/**
 * Validates the form with the same core validator CI uses and returns the JSON text for the file.
 * `today` (`YYYY-MM-DD`, computed locally by the caller) becomes `checkedAt`.
 */
export function buildRaceFile(input: RaceFormInput, today: string): RaceFileResult {
  const errors: Partial<Record<RaceFormField, string>> = {};
  const other = parseOtherDistances(input.otherDistances);
  if (other.invalid.length > 0) errors.otherDistances = `Nie rozumiem: ${other.invalid.join(", ")}. Wpisz kilometry, np. 7,5 15.`;
  const distances = [...new Set([...input.presetDistances, ...other.km])].sort((a, b) => b - a);

  const raw: Record<string, unknown> = {
    id: raceSlug(input.name, input.city, input.date),
    name: trimmed(input.name),
    city: trimmed(input.city),
    date: trimmed(input.date),
    distancesKm: distances,
    sourceUrl: trimmed(input.sourceUrl),
    checkedAt: today,
  };
  if (trimmed(input.registrationDate) || trimmed(input.registrationTime)) {
    raw.registrationOpens = {
      date: trimmed(input.registrationDate),
      ...(trimmed(input.registrationTime) ? { time: trimmed(input.registrationTime) } : {}),
    };
  }
  if (trimmed(input.timeLimitMinutes)) {
    raw.timeLimitMinutes = /^\d+$/.test(trimmed(input.timeLimitMinutes)) ? Number(trimmed(input.timeLimitMinutes)) : trimmed(input.timeLimitMinutes);
  }
  if (input.surface) raw.surface = input.surface;
  if (input.profile) raw.profile = input.profile;
  if (trimmed(input.courseNote)) raw.courseNote = trimmed(input.courseNote);

  const result = parseCatalogRace(raw);
  if (!result.ok) {
    for (const message of result.errors) {
      const field = fieldOf(message);
      // A date after the race day makes `checkedAt` fail: show it on the date field with a clear reason.
      if (field && !errors[field]) {
        errors[field] = message.startsWith("checkedAt: data sprawdzenia nie może")
          ? "Podaj dzień startu nie wcześniejszy niż dziś (dane porównujesz ze stroną organizatora dzisiaj)."
          : message.replace(/^[\w.]+: /, "");
      }
    }
    if (Object.keys(errors).length === 0) errors.name = result.errors[0] ?? "Niepoprawne dane";
    return { ok: false, errors };
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const race = result.race;
  const json = `${JSON.stringify(race, null, 2)}\n`;
  return { ok: true, id: race.id, filename: `${race.id}.json`, json };
}

export { RACE_PROFILES, RACE_SURFACES };
