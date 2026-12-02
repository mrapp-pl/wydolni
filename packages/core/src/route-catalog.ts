// Trasy od biegaczy (#346): pliki `content/trasy/<miasto>/<id>.json` — własny opis i (opcjonalnie) własny ślad autora.
// Warunki prywatności z decyzji właściciela (30.11): bez danych osobowych autora w pliku, ślad bez punktów w promieniu
// ok. 200 m od startu i mety, zgoda autora na licencję wkładu. Czyste funkcje: bez I/O i UI.

import { haversineM } from "./activity-model";

export const ROUTE_SURFACES = ["asfalt", "szuter", "grunt", "mieszana"] as const;
export type RouteSurface = (typeof ROUTE_SURFACES)[number];

/** Licencja wkładu, na którą autor wyraża zgodę przy zgłoszeniu. */
export const ROUTE_LICENSE = "CC-BY-4.0";
/** Promień przycięcia śladu wokół startu i mety (ochrona miejsca zamieszkania), m. */
export const ROUTE_PRIVACY_RADIUS_M = 200;

export type RoutePoint = { lat: number; lon: number };

export type RouteEntry = {
  id: string;
  name: string;
  city: string;
  /** Slug miasta = nazwa katalogu w `content/trasy/`. */
  citySlug: string;
  distanceKm: number;
  /** Suma podejść, m (0 dla płaskiej). */
  ascentM: number;
  surface: RouteSurface;
  /** Opis własnymi słowami autora. */
  notes: string;
  /** Zgoda autora na licencję wkładu — wymagana, a wartość to dokładnie `ROUTE_LICENSE`. */
  license: typeof ROUTE_LICENSE;
  /** Opcjonalny ślad, już przycięty (`trimRouteTrack`): same współrzędne, bez czasu i tętna. */
  track?: readonly RoutePoint[];
};

export type RouteParseResult = { ok: true; route: RouteEntry } | { ok: false; errors: string[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /\S+@\S+\.\S+/;
const PHONE = /(?:\+?\d[\s-]?){9,}/;
const URL_LIKE = /https?:\/\/|www\./i;
const MAX_NAME = 120;
const MAX_NOTES = 800;
const MAX_DISTANCE_KM = 250;
const MAX_TRACK_POINTS = 5000;
/** Dopuszczalna różnica między deklarowanym dystansem a długością śladu (ślad jest przycięty, więc krótszy). */
const TRACK_TOLERANCE = 0.15;
const ALLOWED_KEYS = new Set(["id", "name", "city", "citySlug", "distanceKm", "ascentM", "surface", "notes", "license", "track"]);

function shortText(value: unknown, field: string, max: number, errors: string[]): string {
  if (typeof value !== "string" || !value.trim()) {
    errors.push(`${field}: wymagany niepusty tekst`);
    return "";
  }
  const trimmed = value.trim();
  if (trimmed.length > max) errors.push(`${field}: za długie (max ${max} znaków)`);
  if (EMAIL.test(trimmed) || PHONE.test(trimmed)) errors.push(`${field}: bez danych kontaktowych (e-mail, telefon)`);
  return trimmed;
}

/** Długość śladu w km (suma odcinków po kuli). */
export function trackLengthKm(track: readonly RoutePoint[]): number {
  let m = 0;
  for (let i = 1; i < track.length; i++) m += haversineM(track[i - 1]!, track[i]!);
  return m / 1000;
}

/**
 * Przycina ślad pod publikację: usuwa punkty w promieniu `radiusM` od pierwszego i ostatniego punktu oryginału
 * (strefa prywatności początku i mety). Nie zmienia wejścia; dla krótkiej trasy w całości w strefie zwraca [].
 */
export function trimRouteTrack(track: readonly RoutePoint[], radiusM = ROUTE_PRIVACY_RADIUS_M): RoutePoint[] {
  const first = track[0];
  const last = track[track.length - 1];
  if (!first || !last) return [];
  return track.filter((p) => haversineM(first, p) > radiusM && haversineM(last, p) > radiusM).map((p) => ({ lat: p.lat, lon: p.lon }));
}

/** Wczytuje i sprawdza jeden wpis trasy (dane z zewnątrz → `unknown`). Nieznane pola są błędem — to ochrona przed danymi autora. */
export function parseRoute(input: unknown): RouteParseResult {
  const errors: string[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: ["wpis musi być obiektem"] };
  }
  const raw = input as Record<string, unknown>;
  for (const key of Object.keys(raw)) {
    if (!ALLOWED_KEYS.has(key)) errors.push(`${key}: pole niedozwolone (żadnych danych autora ani czasu/tętna)`);
  }
  const id = shortText(raw.id, "id", MAX_NAME, errors);
  if (id && !SLUG.test(id)) errors.push("id: tylko a-z, 0-9 i „-”");
  const citySlug = shortText(raw.citySlug, "citySlug", MAX_NAME, errors);
  if (citySlug && !SLUG.test(citySlug)) errors.push("citySlug: tylko a-z, 0-9 i „-”");
  const name = shortText(raw.name, "name", MAX_NAME, errors);
  const city = shortText(raw.city, "city", MAX_NAME, errors);
  const notes = shortText(raw.notes, "notes", MAX_NOTES, errors);
  if (URL_LIKE.test(notes)) errors.push("notes: bez adresów www — opis własnymi słowami");

  const distanceKm = raw.distanceKm;
  if (typeof distanceKm !== "number" || !Number.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > MAX_DISTANCE_KM) {
    errors.push(`distanceKm: liczba z zakresu (0, ${MAX_DISTANCE_KM}] km`);
  }
  const ascentM = raw.ascentM;
  if (typeof ascentM !== "number" || !Number.isFinite(ascentM) || ascentM < 0 || ascentM > 10_000) {
    errors.push("ascentM: liczba z zakresu [0, 10000] m");
  }
  const surface = raw.surface;
  if (typeof surface !== "string" || !(ROUTE_SURFACES as readonly string[]).includes(surface)) {
    errors.push(`surface: jedno z ${ROUTE_SURFACES.join(", ")}`);
  }
  if (raw.license !== ROUTE_LICENSE) errors.push(`license: wymagana zgoda autora na licencję ${ROUTE_LICENSE}`);

  let track: RoutePoint[] | undefined;
  if (raw.track !== undefined) {
    if (!Array.isArray(raw.track) || raw.track.length < 2 || raw.track.length > MAX_TRACK_POINTS) {
      errors.push(`track: lista 2–${MAX_TRACK_POINTS} punktów {lat, lon}`);
    } else {
      track = [];
      for (const p of raw.track) {
        const point = p as Record<string, unknown> | null;
        const keys = point && typeof point === "object" ? Object.keys(point) : [];
        const okShape =
          keys.length === 2 && typeof point?.lat === "number" && typeof point?.lon === "number" && Number.isFinite(point.lat) && Number.isFinite(point.lon);
        if (!okShape || Math.abs(point.lat as number) > 90 || Math.abs(point.lon as number) > 180) {
          errors.push("track: punkt to dokładnie {lat, lon} w poprawnym zakresie (bez czasu i tętna)");
          track = undefined;
          break;
        }
        track.push({ lat: point.lat as number, lon: point.lon as number });
      }
      if (track && typeof distanceKm === "number" && distanceKm > 0) {
        const len = trackLengthKm(track);
        if (len > distanceKm * (1 + TRACK_TOLERANCE)) errors.push("track: ślad dłuższy niż deklarowany dystans");
        if (len < distanceKm * (1 - TRACK_TOLERANCE) - 2 * (ROUTE_PRIVACY_RADIUS_M / 1000) * 2) {
          errors.push("track: ślad dużo krótszy niż dystans (po przycięciu początku i mety)");
        }
      }
    }
  }
  if (errors.length > 0) return { ok: false, errors };
  const route: RouteEntry = {
    id,
    name,
    city,
    citySlug,
    distanceKm: distanceKm as number,
    ascentM: ascentM as number,
    surface: surface as RouteSurface,
    notes,
    license: ROUTE_LICENSE,
    ...(track ? { track } : {}),
  };
  return { ok: true, route };
}

/** Błędy całego katalogu. `files` = pary (ścieżka względem `content/trasy`, np. `krakow/blonia.json`, zawartość). */
export function validateRoutes(files: readonly { file: string; data: unknown }[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const { file, data } of files) {
    const result = parseRoute(data);
    if (!result.ok) {
      errors.push(...result.errors.map((e) => `${file}: ${e}`));
      continue;
    }
    const { route } = result;
    if (seen.has(route.id)) errors.push(`${file}: duplikat id „${route.id}”`);
    seen.add(route.id);
    if (file !== `${route.citySlug}/${route.id}.json`) errors.push(`${file}: ścieżka musi być <citySlug>/<id>.json`);
  }
  return errors;
}
