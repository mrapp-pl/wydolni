// Strony „bieganie w mieście” (#181, decyzja właściciela 30.11.2026): własny tekst, linki do oficjalnych źródeł,
// bez terminarzy, wyników i logo organizatorów. Treść żyje w plikach `content/miasta/<slug>.json` (#507); ten moduł
// tylko je waliduje (`parseCityPage`) — czyste funkcje, bez I/O i UI. Wczytuje je `apps/web/src/lib/city-catalog-files.ts`.

import { isIsoDate } from "./calendar";

/** Zamknięta lista cech miejsca (#719) — tylko fakty, bez ocen. */
export const CITY_PLACE_FEATURES = ["lit", "flat", "traffic-free", "stroller", "dog-friendly", "unpaved"] as const;
export type CityPlaceFeature = (typeof CITY_PLACE_FEATURES)[number];

export interface CityPlace {
  name: string;
  /** jedno zdanie własnymi słowami: czym to miejsce jest dla biegacza */
  note: string;
  /** opcjonalne cechy z zamkniętej listy `CITY_PLACE_FEATURES` (bez duplikatów) */
  features?: readonly CityPlaceFeature[];
}

export interface CitySource {
  label: string;
  /** tylko oficjalna strona główna (miasto, parkrun) — nie kopiujemy cudzych treści */
  url: string;
}

export interface CityPage {
  slug: string;
  name: string;
  /** miejscownik: „w Krakowie” */
  locative: string;
  intro: string;
  places: readonly CityPlace[];
  sources: readonly CitySource[];
  /** YYYY-MM-DD ręcznej weryfikacji faktów; null = jeszcze niezweryfikowane (strona pokazuje zastrzeżenie) */
  verifiedAt: string | null;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /\S+@\S+\.\S+/;
const PHONE = /(?:\+?\d[\s-]?){9,}/;
const URL_LIKE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:pl|com|eu|org|net)\b/i;
const MAX_NAME = 80;
const MAX_INTRO = 600;
const MAX_NOTE = 220;
const MIN_PLACES = 3;
const MAX_PLACES = 8;
const MAX_SOURCES = 4;

export type CityParseResult = { ok: true; city: CityPage } | { ok: false; errors: string[] };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isHttpsRoot(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}

/** Tekst bez adresów internetowych i danych kontaktowych, w limicie znaków. */
function plain(value: unknown, field: string, max: number, errors: string[]): string {
  if (typeof value !== "string" || !value.trim()) {
    errors.push(`${field}: wymagany niepusty tekst`);
    return "";
  }
  const v = value.trim();
  if (v.length > max) errors.push(`${field}: za długie (max ${max} znaków)`);
  if (EMAIL.test(v) || PHONE.test(v)) errors.push(`${field}: bez danych kontaktowych (e-mail, telefon)`);
  if (URL_LIKE.test(v)) errors.push(`${field}: bez adresów internetowych w tekście (adres tylko w sources)`);
  return v;
}

function unknownKeys(raw: Record<string, unknown>, allowed: readonly string[], where: string, errors: string[]): void {
  for (const k of Object.keys(raw)) if (!allowed.includes(k)) errors.push(`${where}: nieznane pole „${k}”`);
}

/** Wczytuje i sprawdza jeden plik `content/miasta/<slug>.json` (dane z zewnątrz → `unknown`; nieznane pola to błąd). */
export function parseCityPage(input: unknown): CityParseResult {
  if (!isObject(input)) return { ok: false, errors: ["wpis musi być obiektem"] };
  const errors: string[] = [];
  unknownKeys(input, ["slug", "name", "locative", "intro", "places", "sources", "verifiedAt"], "wpis", errors);
  const slug = typeof input.slug === "string" ? input.slug.trim() : "";
  if (!SLUG.test(slug)) errors.push("slug: tylko a-z, 0-9 i „-”");
  const name = plain(input.name, "name", MAX_NAME, errors);
  const locative = plain(input.locative, "locative", MAX_NAME, errors);
  const intro = plain(input.intro, "intro", MAX_INTRO, errors);

  const places: CityPlace[] = [];
  if (!Array.isArray(input.places) || input.places.length < MIN_PLACES || input.places.length > MAX_PLACES) {
    errors.push(`places: lista ${MIN_PLACES}–${MAX_PLACES} miejsc`);
  } else {
    input.places.forEach((p, i) => {
      if (!isObject(p)) return void errors.push(`places[${i}]: musi być obiektem`);
      unknownKeys(p, ["name", "note", "features"], `places[${i}]`, errors);
      const place: CityPlace = { name: plain(p.name, `places[${i}].name`, MAX_NAME, errors), note: plain(p.note, `places[${i}].note`, MAX_NOTE, errors) };
      if (p.features !== undefined) {
        const f = p.features;
        const valid = (x: unknown): x is CityPlaceFeature => typeof x === "string" && (CITY_PLACE_FEATURES as readonly string[]).includes(x);
        if (!Array.isArray(f) || f.length === 0 || !f.every(valid) || new Set(f).size !== f.length) {
          errors.push(`places[${i}].features: niepusta lista bez powtórzeń z: ${CITY_PLACE_FEATURES.join(", ")}`);
        } else {
          place.features = f;
        }
      }
      places.push(place);
    });
  }

  const sources: CitySource[] = [];
  if (!Array.isArray(input.sources) || input.sources.length === 0 || input.sources.length > MAX_SOURCES) {
    errors.push(`sources: lista 1–${MAX_SOURCES} oficjalnych źródeł`);
  } else {
    input.sources.forEach((s, i) => {
      if (!isObject(s)) return void errors.push(`sources[${i}]: musi być obiektem`);
      unknownKeys(s, ["label", "url"], `sources[${i}]`, errors);
      const label = typeof s.label === "string" ? s.label.trim() : "";
      if (!label || label.length > MAX_NAME + 40) errors.push(`sources[${i}].label: niepusty tekst, max ${MAX_NAME + 40} znaków`);
      const url = typeof s.url === "string" ? s.url.trim() : "";
      if (!isHttpsRoot(url)) errors.push(`sources[${i}].url: tylko strona główna https (np. https://www.miasto.pl/)`);
      sources.push({ label, url });
    });
  }

  const verifiedAt = input.verifiedAt;
  if (verifiedAt !== null && !(typeof verifiedAt === "string" && isIsoDate(verifiedAt))) {
    errors.push("verifiedAt: null albo istniejący dzień YYYY-MM-DD");
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, city: { slug, name, locative, intro, places, sources, verifiedAt: verifiedAt as string | null } };
}

/** Szuka miasta po adresie na liście wczytanej z plików; `undefined` dla nieznanego. */
export const findCityPage = (cities: readonly CityPage[], slug: string): CityPage | undefined => cities.find((c) => c.slug === slug);

/** Zastrzeżenie pokazywane na stronie: kiedy fakty sprawdzono ręcznie, a kiedy jeszcze nie. */
export function cityVerificationNote(city: CityPage): string {
  return city.verifiedAt
    ? `Opis sprawdzony ręcznie: ${city.verifiedAt}. Przed wyjściem sprawdź lokalnie aktualny stan tras.`
    : "Opis przygotowany własnymi słowami, jeszcze bez ręcznej weryfikacji na miejscu. Sprawdź lokalnie aktualny stan tras i zamknięcia.";
}
