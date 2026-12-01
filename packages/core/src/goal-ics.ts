// Plan na cel jako plik .ics (#285): cel + data startu → blok z generatora → wydarzenia całodniowe (albo z godziną treningu, gdy ją podano).
// Czysta funkcja, bez kont i zapisu: wejście przychodzi z formularza (stan w URL), wynik to tekst pliku.
// Zakres z #285 i #852: 5 km, 10 km, półmaraton, maraton; poziom początkujący–średni; plan z istniejącego generatora.

import { daysBetween } from "./calendar";
import type { Level } from "./catalog";
import { type GeneratedBlock, type RaceKind, generateBlock, raceKind } from "./generator";
import { type ICalEvent, buildICalendar } from "./ical";
import { parseClockTime } from "./race-day";

export const GOAL_ICS_KINDS: readonly RaceKind[] = ["5k", "10k", "hm", "marathon"];
export const GOAL_ICS_LEVELS: readonly Level[] = ["A", "B"];
/** Najkrótszy i najdłuższy plan (tygodnie od najbliższego poniedziałku do startu). */
export const GOAL_ICS_MIN_WEEKS = 6;
export const GOAL_ICS_MAX_WEEKS = 30;
/** Maraton wymaga dłuższego przygotowania niż pozostałe dystanse. */
export const GOAL_ICS_MARATHON_MIN_WEEKS = 12;

export interface GoalIcsInput {
  /** dystans celu w km (5, 10 albo 21,0975) */
  distanceKm: number;
  /** dzień startu "YYYY-MM-DD" */
  raceDate: string;
  /** dziś "YYYY-MM-DD" (lokalnie, Europe/Warsaw) */
  today: string;
  level: Level;
  baseWeeklyKm: number;
  daysPerWeek: 4 | 5 | 6;
  /** nazwa celu w tytule startu, np. „Mój pierwszy półmaraton” */
  raceName?: string;
  /** godzina treningów "HH:MM" (Europe/Warsaw); brak = wydarzenia całodniowe. Start zawsze całodniowy. */
  trainingTime?: string | null;
}

/** Orientacyjna długość wpisu w kalendarzu: ok. 7 min/km + 10 min na rozgrzewkę, z zapasem (to rezerwacja okna, nie prognoza). */
export function trainingSlotMinutes(distanceKm: number): number {
  return Math.min(240, Math.max(30, Math.ceil((distanceKm * 7 + 10) / 5) * 5));
}

export type GoalIcsIssue = "bad_date" | "past" | "too_soon" | "too_far" | "distance" | "level" | "base_km" | "time";

export type GoalIcsResult =
  | { ok: true; ics: string; block: GeneratedBlock; kind: RaceKind; eventCount: number }
  | { ok: false; issue: GoalIcsIssue };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Wejście poza zakresem → powód (do komunikatu w formularzu), bez wyjątków. */
export function goalToIcs(input: GoalIcsInput, now: Date): GoalIcsResult {
  if (!DATE.test(input.raceDate) || !DATE.test(input.today)) return { ok: false, issue: "bad_date" };
  if (input.raceDate <= input.today) return { ok: false, issue: "past" };
  if (!Number.isFinite(input.distanceKm) || !GOAL_ICS_KINDS.includes(raceKind(input.distanceKm)) || input.distanceKm < 4 || input.distanceKm > 45) {
    return { ok: false, issue: "distance" };
  }
  if (!GOAL_ICS_LEVELS.includes(input.level)) return { ok: false, issue: "level" };
  if (!Number.isFinite(input.baseWeeklyKm) || input.baseWeeklyKm < 0 || input.baseWeeklyKm > 150) return { ok: false, issue: "base_km" };
  const timeText = input.trainingTime?.trim() || null;
  if (timeText !== null) {
    const m = parseClockTime(timeText);
    if (m === null || m >= 1440) return { ok: false, issue: "time" };
  }
  const weeksAway = Math.floor(daysBetween(input.today, input.raceDate) / 7);
  const minWeeks = raceKind(input.distanceKm) === "marathon" ? GOAL_ICS_MARATHON_MIN_WEEKS : GOAL_ICS_MIN_WEEKS;
  if (weeksAway < minWeeks) return { ok: false, issue: "too_soon" };
  if (weeksAway > GOAL_ICS_MAX_WEEKS) return { ok: false, issue: "too_far" };

  const kind = raceKind(input.distanceKm);
  const name = input.raceName?.trim() || "Start";
  const block = generateBlock({
    race: { date: input.raceDate, distanceKm: input.distanceKm, name, priority: "A" },
    today: input.today,
    level: input.level,
    baseWeeklyKm: input.baseWeeklyKm,
    daysPerWeek: input.daysPerWeek,
  });
  if (block.days.length === 0 || block.violations.length > 0) return { ok: false, issue: "too_soon" };

  const events: ICalEvent[] = block.days.map((d) => {
    const timed = timeText !== null && d.kind !== "race";
    const note = "Plan z Wydolni (wydolni.pl). Przykład informacyjny, nie porada medyczna.";
    return {
      // Stały UID z daty i rodzaju: ponowny import zastępuje wpisy zamiast je dublować.
      uid: `plan-${kind}-${d.date}`,
      summary: d.kind === "race" ? d.title : `${d.title} (${d.distanceKm} km)`,
      date: d.date,
      startTime: timed ? timeText : null,
      durationMin: timed ? trainingSlotMinutes(d.distanceKm) : undefined,
      description: d.kind === "race" ? null : `${d.description}\n\n${timed ? "Długość wpisu w kalendarzu jest orientacyjna (zapas czasu). " : ""}${note}`,
    };
  });
  return { ok: true, ics: buildICalendar(events, { now, name: `Plan na ${name}` }), block, kind, eventCount: events.length };
}

export type BaseKmInput = { kind: "empty" } | { kind: "invalid" } | { kind: "beginner" } | { kind: "km"; km: number };

/**
 * Pole „kilometry tygodniowo” z formularza „Plan na cel”: puste i śmieci to osobne przypadki, 0 = „dopiero zaczynam”
 * (zamiast planu na cel kierujemy do planu od zera), przecinek jak kropka.
 */
export function parseBaseKm(text: string): BaseKmInput {
  const clean = text.trim().replace(",", ".");
  if (clean === "") return { kind: "empty" };
  if (!/^\d+(\.\d+)?$/.test(clean)) return { kind: "invalid" };
  const km = Number(clean);
  return km <= 0 ? { kind: "beginner" } : { kind: "km", km };
}

/** Dystans w adresie `/plan-na-cel?dystans=…` → wartość pola wyboru w kreatorze. */
const GOAL_DISTANCE_PARAM: Readonly<Record<string, string>> = { "5": "5", "10": "10", hm: "21.0975", maraton: "42.195" };

/** Adres kreatora z wybranym dystansem. */
export function goalPlanHref(kind: RaceKind): string {
  const param = { "5k": "5", "10k": "10", hm: "hm", marathon: "maraton" }[kind];
  return `/plan-na-cel?dystans=${param}`;
}

/** Wartość `dystans` z adresu → wartość pola wyboru (`"5"`, `"10"`, `"21.0975"`); nieznana → `null`. */
export function parseGoalDistanceParam(value: string | null | undefined): string | null {
  if (!value) return null;
  return Object.prototype.hasOwnProperty.call(GOAL_DISTANCE_PARAM, value) ? (GOAL_DISTANCE_PARAM[value] ?? null) : null;
}

const GOAL_DISTANCE_VALUES = ["5", "10", "21.0975"] as const;

/** Dystans z kalkulatora (km) → wartość `?cel=` dla „Planu na cel”; null, gdy to nie 5 km, 10 km ani półmaraton (±1%). */
export function goalDistanceParam(km: number): (typeof GOAL_DISTANCE_VALUES)[number] | null {
  if (!Number.isFinite(km)) return null;
  return GOAL_DISTANCE_VALUES.find((v) => Math.abs(km - Number(v)) <= Number(v) * 0.01) ?? null;
}
