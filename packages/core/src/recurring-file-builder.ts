// Builder for `content/cykliczne/<id>.json` (#1012): turns plain form values into a catalogue file that passes
// `parseRecurringRun`, with one message per field. Pure functions: no I/O, no clock (`today` is a parameter).

import { parseRecurringRun } from "./recurring-runs";
import { slugify } from "./race-file-builder";

export type RecurringFormInput = {
  name: string;
  city: string;
  /** `"1"`–`"7"` (Monday–Sunday) as chosen in a select; empty until chosen. */
  weekday: string;
  /** `HH:MM`. */
  time: string;
  startPlace: string;
  sourceUrl: string;
  free: boolean;
};

export type RecurringFormField = keyof RecurringFormInput;

export const EMPTY_RECURRING_FORM: RecurringFormInput = {
  name: "",
  city: "",
  weekday: "",
  time: "",
  startPlace: "",
  sourceUrl: "",
  free: true,
};

export type RecurringFileResult =
  | { ok: true; id: string; filename: string; json: string }
  | { ok: false; errors: Partial<Record<RecurringFormField, string>> };

const MAX_ID = 80;

/** Catalogue id from name plus city (added when the name does not already contain it). */
export function recurringSlug(name: string, city: string): string {
  const base = slugify(name);
  const citySlug = slugify(city);
  const full = citySlug && !base.includes(citySlug.slice(0, Math.max(4, citySlug.length - 2))) ? `${base}-${citySlug}` : base;
  return full.slice(0, MAX_ID).replace(/-+$/g, "");
}

const FIELDS: readonly RecurringFormField[] = ["name", "city", "weekday", "time", "startPlace", "sourceUrl", "free"];

const MESSAGES: Partial<Record<RecurringFormField, string>> = {
  weekday: "Wybierz dzień tygodnia.",
  time: "Podaj godzinę startu w formacie GG:MM, np. 09:00.",
  sourceUrl: "Podaj adres strony organizatora, zaczynający się od https://.",
};

function polishMessage(field: RecurringFormField, head: string, message: string): string {
  if (/contact data/.test(message)) return "Bez danych kontaktowych: e-maili i telefonów.";
  if (/too long/.test(message)) return "Tekst jest za długi (maks. 120 znaków).";
  if (/required non-empty/.test(message)) return "To pole jest wymagane.";
  if (head === "id") return "Nazwa i miasto muszą zawierać litery lub cyfry.";
  return MESSAGES[field] ?? message.replace(/^[\w.]+: /, "");
}

/**
 * Validates the form with the same core validator CI uses and returns the JSON text for the file.
 * `today` (`YYYY-MM-DD`, computed locally by the caller) becomes `checkedAt`.
 */
export function buildRecurringFile(input: RecurringFormInput, today: string): RecurringFileResult {
  const weekday = /^[1-7]$/.test(input.weekday.trim()) ? Number(input.weekday.trim()) : input.weekday.trim();
  const raw = {
    id: recurringSlug(input.name, input.city),
    name: input.name.trim(),
    city: input.city.trim(),
    weekday,
    time: input.time.trim(),
    startPlace: input.startPlace.trim(),
    sourceUrl: input.sourceUrl.trim(),
    checkedAt: today,
    free: input.free,
  };
  const result = parseRecurringRun(raw);
  if (!result.ok) {
    const errors: Partial<Record<RecurringFormField, string>> = {};
    for (const message of result.errors) {
      const head = message.split(":")[0] ?? "";
      const field = FIELDS.find((f) => f === head) ?? (head === "id" ? "name" : null);
      if (field && !errors[field]) errors[field] = polishMessage(field, head, message);
    }
    if (Object.keys(errors).length === 0) errors.name = result.errors[0] ?? "Niepoprawne dane";
    return { ok: false, errors };
  }
  const run = result.run;
  return { ok: true, id: run.id, filename: `${run.id}.json`, json: `${JSON.stringify(run, null, 2)}\n` };
}
