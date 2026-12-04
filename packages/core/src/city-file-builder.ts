// Builder for `content/miasta/<slug>.json` (#935): turns plain form values into a city page file that passes
// `parseCityPage`, with one message per field. Pure functions: no I/O, no clock (`today` is a parameter).

import { CITY_PLACE_FEATURES, parseCityPage, type CityPlaceFeature } from "./city-pages";
import { slugify } from "./race-file-builder";

export const CITY_FORM_MAX_PLACES = 8;
export const CITY_FORM_MIN_PLACES = 3;
export const CITY_FORM_MAX_SOURCES = 4;

export type CityFormPlace = { name: string; note: string; features: readonly CityPlaceFeature[] };
export type CityFormSource = { label: string; url: string };

export type CityFormInput = {
  name: string;
  /** Locative form, e.g. "Krakowie". */
  locative: string;
  intro: string;
  places: readonly CityFormPlace[];
  sources: readonly CityFormSource[];
  /** The user ticked "I checked these facts at the sources today": `verifiedAt` becomes today, otherwise null. */
  verifiedToday: boolean;
};

/** Error keys: `name`, `locative`, `intro`, `places`, `places.<i>.name|note|features`, `sources`, `sources.<i>.label|url`, `form`. */
export type CityFormErrors = Record<string, string>;

export const EMPTY_CITY_FORM: CityFormInput = {
  name: "",
  locative: "",
  intro: "",
  places: Array.from({ length: CITY_FORM_MIN_PLACES }, () => ({ name: "", note: "", features: [] })),
  sources: [{ label: "", url: "" }],
  verifiedToday: false,
};

export type CityFileResult =
  | { ok: true; slug: string; filename: string; json: string }
  | { ok: false; errors: CityFormErrors };

const blank = (s: string) => s.trim() === "";

/** `places[2].note: …` → `places.2.note`; unknown heads → `form`. */
function keyOf(message: string): string {
  const head = message.split(":")[0] ?? "";
  const key = head.replace(/\[(\d+)\]/g, ".$1");
  return /^(name|locative|intro|places|sources)(\.\d+\.(name|note|features|label|url))?$/.test(key) ? key : "form";
}

/** Validates the form with the same core validator CI uses and returns the JSON text for the file. */
export function buildCityFile(input: CityFormInput, today: string): CityFileResult {
  // Untouched rows are dropped, so spare empty rows never cause errors; half-filled rows are validated.
  const places = input.places.filter((p) => !blank(p.name) || !blank(p.note) || p.features.length > 0);
  const sources = input.sources.filter((s) => !blank(s.label) || !blank(s.url));
  const slug = slugify(input.name);
  const raw = {
    slug,
    name: input.name.trim(),
    locative: input.locative.trim(),
    intro: input.intro.trim(),
    places: places.map((p) => ({
      name: p.name.trim(),
      note: p.note.trim(),
      ...(p.features.length > 0 ? { features: CITY_PLACE_FEATURES.filter((f) => p.features.includes(f)) } : {}),
    })),
    sources: sources.map((s) => ({ label: s.label.trim(), url: s.url.trim() })),
    verifiedAt: input.verifiedToday ? today : null,
  };
  const result = parseCityPage(raw);
  if (!result.ok) {
    const errors: CityFormErrors = {};
    for (const message of result.errors) {
      const key = keyOf(message);
      if (!errors[key]) errors[key] = message.replace(/^[^:]+: /, "");
    }
    return { ok: false, errors };
  }
  return { ok: true, slug: result.city.slug, filename: `${result.city.slug}.json`, json: `${JSON.stringify(result.city, null, 2)}\n` };
}
