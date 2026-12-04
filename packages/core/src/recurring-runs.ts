// Katalog biegów cyklicznych (#74): pliki `content/cykliczne/*.json` — tylko publiczne fakty o wydarzeniu,
// ze stroną organizatora jako źródłem. Czyste funkcje: bez I/O i UI; żadnych danych osobowych.

import { isIsoDate } from "./calendar";
import { parseClockTime } from "./race-day";

/** Dzień tygodnia ISO: 1 = poniedziałek … 7 = niedziela. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type RecurringRun = {
  id: string;
  name: string;
  city: string;
  weekday: IsoWeekday;
  /** Godzina startu `HH:MM` (Europe/Warsaw). */
  time: string;
  /** Miejsce startu (park, ulica) — bez danych kontaktowych. */
  startPlace: string;
  /** Strona organizatora (https) — obowiązkowe źródło. */
  sourceUrl: string;
  /** Dzień sprawdzenia danych na stronie organizatora `YYYY-MM-DD`. */
  checkedAt: string;
  /** Udział bezpłatny (wg organizatora). */
  free: boolean;
};

export const WEEKDAY_NAMES_PL: Readonly<Record<IsoWeekday, string>> = {
  1: "Poniedziałek",
  2: "Wtorek",
  3: "Środa",
  4: "Czwartek",
  5: "Piątek",
  6: "Sobota",
  7: "Niedziela",
};

export type RecurringParseResult = { ok: true; run: RecurringRun } | { ok: false; errors: string[] };

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL = /\S+@\S+\.\S+/;
const PHONE = /(?:\+?\d[\s-]?){9,}/;
const MAX_TEXT = 120;
const ALLOWED_KEYS = new Set(["id", "name", "city", "weekday", "time", "startPlace", "sourceUrl", "checkedAt", "free"]);

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function text(value: unknown, field: string, errors: string[]): string {
  if (typeof value !== "string" || !value.trim()) {
    errors.push(`${field}: required non-empty text`);
    return "";
  }
  const v = value.trim();
  if (v.length > MAX_TEXT) errors.push(`${field}: too long (max ${MAX_TEXT})`);
  if (EMAIL.test(v) || PHONE.test(v)) errors.push(`${field}: no contact data (e-mail, phone)`);
  return v;
}

/** Validates one entry (e.g. after `JSON.parse` of a `content/cykliczne` file). External data → `unknown`. */
export function parseRecurringRun(input: unknown): RecurringParseResult {
  const errors: string[] = [];
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: ["entry must be an object"] };
  }
  const raw = input as Record<string, unknown>;
  for (const key of Object.keys(raw)) if (!ALLOWED_KEYS.has(key)) errors.push(`${key}: unknown field (personal data is not accepted)`);
  const id = text(raw.id, "id", errors);
  if (id && !ID.test(id)) errors.push("id: only a-z, 0-9 and '-'");
  const name = text(raw.name, "name", errors);
  const city = text(raw.city, "city", errors);
  const startPlace = text(raw.startPlace, "startPlace", errors);
  const w = raw.weekday;
  if (typeof w !== "number" || !Number.isInteger(w) || w < 1 || w > 7) errors.push("weekday: integer 1 (Monday) to 7 (Sunday)");
  const time = typeof raw.time === "string" ? raw.time.trim() : "";
  if (parseClockTime(time) === null) errors.push("time: HH:MM");
  const sourceUrl = typeof raw.sourceUrl === "string" ? raw.sourceUrl.trim() : "";
  if (!isHttpsUrl(sourceUrl)) errors.push("sourceUrl: https address of the organiser's page is required");
  const checkedAt = typeof raw.checkedAt === "string" ? raw.checkedAt : "";
  if (!isIsoDate(checkedAt)) errors.push("checkedAt: existing day YYYY-MM-DD");
  if (typeof raw.free !== "boolean") errors.push("free: true or false");
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    run: { id, name, city, weekday: w as IsoWeekday, time, startPlace, sourceUrl, checkedAt, free: raw.free as boolean },
  };
}

export type WeekdayGroup = { weekday: IsoWeekday; label: string; runs: RecurringRun[] };

/** Groups runs by weekday (Monday first), then sorted by time, city and name. Empty weekdays are omitted. */
export function groupRecurringByWeekday(runs: readonly RecurringRun[]): WeekdayGroup[] {
  const groups: WeekdayGroup[] = [];
  for (const weekday of [1, 2, 3, 4, 5, 6, 7] as const) {
    const list = runs
      .filter((r) => r.weekday === weekday)
      .sort((a, b) => a.time.localeCompare(b.time) || a.city.localeCompare(b.city, "pl") || a.name.localeCompare(b.name, "pl"));
    if (list.length > 0) groups.push({ weekday, label: WEEKDAY_NAMES_PL[weekday], runs: list });
  }
  return groups;
}

/** Runs whose data was checked no more than `maxAgeDays` (default 90) before `today`. `today` is a parameter. */
export function freshRecurringRuns(runs: readonly RecurringRun[], today: string, maxAgeDays = 90): RecurringRun[] {
  const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
  return runs.filter((r) => day(today) - day(r.checkedAt) <= maxAgeDays);
}
