// Running tracks directory (#438): files `content/bieznie/<city>/<id>.json`, validated here (pure functions, no I/O or UI).
// Only facts that can be checked at the official source; no personal data, no ratings. Loaded by `apps/web/src/lib/track-files.ts`.

import { isIsoDate } from "./calendar";

export const TRACK_LAP_LENGTHS_M = [200, 250, 300, 333, 400] as const;
export type TrackLapLengthM = (typeof TRACK_LAP_LENGTHS_M)[number];
export const TRACK_SURFACES = ["synthetic", "cinder", "grass", "asphalt"] as const;
export type TrackSurface = (typeof TRACK_SURFACES)[number];
export const TRACK_ACCESS = ["public", "booking", "club"] as const;
export type TrackAccess = (typeof TRACK_ACCESS)[number];

export interface Track {
  /** `<city>/<id>` — city is the folder, id the file name */
  id: string;
  city: string;
  name: string;
  lapM: TrackLapLengthM;
  surface: TrackSurface;
  access: TrackAccess;
  lit: boolean;
  /** official homepage (https root) the facts come from */
  source: { label: string; url: string };
  /** null = not checked by hand yet */
  verifiedAt: string | null;
}

export type TrackParseResult = { ok: true; track: Track } | { ok: false; errors: string[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /\S+@\S+\.\S+/;
const PHONE = /(?:\+?\d[\s-]?){9,}/;
const URL_LIKE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:pl|com|eu|org|net)\b/i;
const MAX_TEXT = 80;
const KEYS = ["name", "lapM", "surface", "access", "lit", "source", "verifiedAt"] as const;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const oneOf = <T extends string | number>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);

function isHttpsRoot(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && u.hostname.includes(".") && !u.username && !u.password && u.pathname === "/" && !u.search && !u.hash;
  } catch {
    return false;
  }
}

/** Parses one file; `city` and `id` come from the path. Unknown fields and contact data are errors. */
export function parseTrack(input: unknown, city: string, id: string): TrackParseResult {
  if (!isObject(input)) return { ok: false, errors: ["entry must be an object"] };
  const errors: string[] = [];
  for (const k of Object.keys(input)) if (!(KEYS as readonly string[]).includes(k)) errors.push(`unknown field "${k}"`);
  if (!SLUG.test(city)) errors.push("city folder: only a-z, 0-9 and '-'");
  if (!SLUG.test(id)) errors.push("file name: only a-z, 0-9 and '-'");

  const text = (v: unknown, field: string): string => {
    const s = typeof v === "string" ? v.trim() : "";
    if (!s || s.length > MAX_TEXT) errors.push(`${field}: non-empty text, max ${MAX_TEXT} characters`);
    else if (EMAIL.test(s) || PHONE.test(s)) errors.push(`${field}: no contact data (e-mail, phone)`);
    else if (URL_LIKE.test(s)) errors.push(`${field}: no web addresses in text (address only in source.url)`);
    return s;
  };
  const name = text(input.name, "name");
  if (!oneOf(TRACK_LAP_LENGTHS_M, input.lapM)) errors.push(`lapM: one of ${TRACK_LAP_LENGTHS_M.join(", ")}`);
  if (!oneOf(TRACK_SURFACES, input.surface)) errors.push(`surface: one of ${TRACK_SURFACES.join(", ")}`);
  if (!oneOf(TRACK_ACCESS, input.access)) errors.push(`access: one of ${TRACK_ACCESS.join(", ")}`);
  if (typeof input.lit !== "boolean") errors.push("lit: true or false");

  let source = { label: "", url: "" };
  if (!isObject(input.source)) {
    errors.push("source: object with label and url");
  } else {
    for (const k of Object.keys(input.source)) if (k !== "label" && k !== "url") errors.push(`source: unknown field "${k}"`);
    source = {
      label: typeof input.source.label === "string" ? input.source.label.trim() : "",
      url: typeof input.source.url === "string" ? input.source.url.trim() : "",
    };
    if (!source.label || source.label.length > 120) errors.push("source.label: non-empty text, max 120 characters");
    if (!isHttpsRoot(source.url)) errors.push("source.url: https homepage only (e.g. https://www.example.pl/)");
  }
  const verifiedAt = input.verifiedAt;
  if (verifiedAt !== null && !(typeof verifiedAt === "string" && isIsoDate(verifiedAt))) errors.push("verifiedAt: null or a real day YYYY-MM-DD");
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    track: {
      id: `${city}/${id}`,
      city,
      name,
      lapM: input.lapM as TrackLapLengthM,
      surface: input.surface as TrackSurface,
      access: input.access as TrackAccess,
      lit: input.lit as boolean,
      source,
      verifiedAt: verifiedAt as string | null,
    },
  };
}

/** Tracks of one city (all when `city` is empty), sorted by name in Polish order. */
export function filterTracks(tracks: readonly Track[], city: string | null): Track[] {
  return tracks.filter((t) => !city || t.city === city).sort((a, b) => a.name.localeCompare(b.name, "pl"));
}

/** Distinct city slugs present in the list, sorted. */
export const trackCities = (tracks: readonly Track[]): string[] => [...new Set(tracks.map((t) => t.city))].sort();

/** Lap length from an address parameter: only values from the fixed list, otherwise null. */
export function parseLapParam(value: string | null | undefined): TrackLapLengthM | null {
  const n = Number(value);
  return oneOf(TRACK_LAP_LENGTHS_M, n) ? n : null;
}
