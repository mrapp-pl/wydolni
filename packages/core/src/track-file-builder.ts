// Builder for `content/bieznie/<city>/<id>.json` (#1013): turns plain form values into a track file that passes
// `parseTrack`, with one message per field. Pure functions: no I/O, no clock (`today` is a parameter).

import { parseTrack, TRACK_ACCESS, TRACK_LAP_LENGTHS_M, TRACK_SURFACES } from "./track-directory";
import { slugify } from "./race-file-builder";

export type TrackFormInput = {
  name: string;
  city: string;
  /** One of `TRACK_LAP_LENGTHS_M` as text (select value); empty until chosen. */
  lapM: string;
  surface: string;
  access: string;
  lit: boolean;
  sourceLabel: string;
  sourceUrl: string;
  /** The contributor confirms the facts were checked today at the official source. */
  verified: boolean;
};

export type TrackFormField = keyof TrackFormInput;

export const EMPTY_TRACK_FORM: TrackFormInput = {
  name: "",
  city: "",
  lapM: "",
  surface: "",
  access: "",
  lit: false,
  sourceLabel: "",
  sourceUrl: "",
  verified: false,
};

export type TrackFileResult =
  | { ok: true; citySlug: string; id: string; filename: string; path: string; json: string }
  | { ok: false; errors: Partial<Record<TrackFormField, string>> };

const MAX_ID = 60;

const FIELD_OF: Record<string, TrackFormField> = {
  name: "name",
  lapM: "lapM",
  surface: "surface",
  access: "access",
  lit: "lit",
  "source.label": "sourceLabel",
  "source.url": "sourceUrl",
  "city folder": "city",
  "file name": "name",
};

function polish(field: TrackFormField, message: string): string {
  if (/contact data/.test(message)) return "Bez danych kontaktowych: e-maili i telefonów.";
  if (/web addresses/.test(message)) return "Bez adresów internetowych w tekście; adres tylko w polu strony oficjalnej.";
  switch (field) {
    case "name": return /file name/.test(message) ? "Nazwa musi zawierać litery lub cyfry." : "Podaj nazwę obiektu (maks. 80 znaków).";
    case "city": return "Podaj miasto (litery lub cyfry).";
    case "lapM": return `Wybierz długość okrążenia: ${TRACK_LAP_LENGTHS_M.join(", ")} m.`;
    case "surface": return "Wybierz nawierzchnię.";
    case "access": return "Wybierz dostęp.";
    case "sourceLabel": return "Podaj nazwę źródła (maks. 120 znaków).";
    case "sourceUrl": return "Podaj stronę główną oficjalnego serwisu: https://… bez podstron.";
    default: return message;
  }
}

/** Validates the form with the same core validator CI uses and returns the JSON text and path of the file. */
export function buildTrackFile(input: TrackFormInput, today: string): TrackFileResult {
  const citySlug = slugify(input.city);
  const id = slugify(input.name).slice(0, MAX_ID).replace(/-+$/g, "");
  const lapText = input.lapM.trim();
  const raw = {
    name: input.name.trim(),
    lapM: /^\d+$/.test(lapText) ? Number(lapText) : lapText,
    surface: input.surface,
    access: input.access,
    lit: input.lit,
    source: { label: input.sourceLabel.trim(), url: input.sourceUrl.trim() },
    verifiedAt: input.verified ? today : null,
  };
  const errors: Partial<Record<TrackFormField, string>> = {};
  const result = parseTrack(raw, citySlug, id);
  if (!result.ok) {
    for (const message of result.errors) {
      const head = message.split(":")[0] ?? "";
      const field = FIELD_OF[head] ?? (message.startsWith("unknown field") ? "name" : null);
      if (field && !errors[field]) errors[field] = polish(field, message);
    }
    if (Object.keys(errors).length === 0) errors.name = result.errors[0] ?? "Niepoprawne dane";
  }
  if (!input.verified) errors.verified = "Potwierdź, że sprawdziłeś(-aś) dane dziś na oficjalnej stronie.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    citySlug,
    id,
    filename: `${id}.json`,
    path: `content/bieznie/${citySlug}/${id}.json`,
    json: `${JSON.stringify(raw, null, 2)}\n`,
  };
}

export { TRACK_ACCESS, TRACK_LAP_LENGTHS_M, TRACK_SURFACES };
