// „Dane do rozmowy” dla asystenta własnych danych: krótkie podsumowanie treningów, planu, startów i celów jako
// tekst. To jedyna droga, którą dane użytkownika trafiają do AI, więc tu pilnujemy zasad:
// - wiersze ze Stravy (`source = 'strava'`) nigdy nie wchodzą do kontekstu (umowa API Stravy, ARCHITECTURE.md);
// - dane o zdrowiu z regeneracji (waga, sen, tętno spoczynkowe, HRV) i cele zdrowotne tylko przy zgodzie
//   na Dane o zdrowiu; dane żywieniowe na razie nie wchodzą wcale;
// - bez imienia, nazwiska, adresu e-mail i lokalizacji — asystent ich nie potrzebuje.
// Wszystkie liczby (tempo, sumy tygodni, trend wagi) liczy @wydolni/core, nie model.

import { formatKm } from "@wydolni/core/activity-format";
import { groupByWeek } from "@wydolni/core/activity-model";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { consentAllows, type GrantedConsents } from "@wydolni/core/consent-scope";
import { formatDuration, formatPace, paceFrom } from "@wydolni/core/time";
import { latestWeight, weightTrend } from "@wydolni/core/wellness";
import { createActivitiesRepo, type ActivityRow } from "./activities";
import type { CollectionOptions } from "./collection";
import { createGoalsRepo, type GoalRow } from "./goals";
import { hasCollection } from "./optional";
import { createPlanRepo, planDayHeadline, type PlanDayRow } from "./plan";
import { createProfileRepo, isCoachVersion, readPaceZones } from "./profile";
import { createRacesRepo, type RaceRow } from "./races";
import type { KeyValueStore } from "./store";
import { createWellnessRepo, type WellnessDay } from "./wellness";

/** Ile dni wstecz treningów i regeneracji trafia do kontekstu. */
export const CONTEXT_HISTORY_DAYS = 28;
/** Najwyżej tyle treningów wypisujemy pojedynczo (najnowsze); starsze są tylko w sumach tygodni. */
export const CONTEXT_MAX_ACTIVITIES = 40;
const NOTE_CHARS = 200;

/** Wiersz pochodzący ze Stravy — nigdy do AI. */
export const isStravaRow = (row: { source?: unknown }) => row.source === "strava";

const SPORTS: Record<string, string> = {
  run: "bieg",
  trail_run: "bieg w terenie",
  treadmill: "bieżnia",
  walk: "spacer",
  hike: "wędrówka",
  ride: "rower",
  swim: "pływanie",
  strength: "siła",
  other: "inna aktywność",
};
const RUN_SPORTS = new Set(["run", "trail_run", "treadmill"]);
const PLAN_STATUS: Record<string, string> = { planned: "zaplanowany", done: "wykonany", changed: "zmieniony", skipped: "pominięty" };
const GOAL_KINDS: Record<string, string> = {
  weight: "waga (kg)",
  steps: "kroki dziennie",
  sleep: "sen (godziny)",
  weekly_km: "kilometry w tygodniu",
  race_time: "czas na starcie (s)",
};

const short = (text: string | null | undefined) => {
  const clean = text?.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return clean.length > NOTE_CHARS ? `${clean.slice(0, NOTE_CHARS - 1)}…` : clean;
};

function activityLine(a: ActivityRow): string {
  const parts: string[] = [`${a.local_date} ${SPORTS[a.sport] ?? a.sport}`];
  if (a.title?.trim()) parts.push(`„${short(a.title)}”`);
  if (a.distance_m) parts.push(`${formatKm(a.distance_m)} km`);
  if (a.duration_s) parts.push(formatDuration(a.duration_s));
  const pace = RUN_SPORTS.has(a.sport) && a.distance_m && a.duration_s ? paceFrom(a.duration_s, a.distance_m / 1000) : null;
  if (pace !== null) parts.push(`tempo ${formatPace(pace)}/km`);
  if (a.avg_hr) parts.push(`śr. tętno ${a.avg_hr}`);
  if (a.max_hr) parts.push(`maks. tętno ${a.max_hr}`);
  if (a.elevation_gain_m) parts.push(`+${Math.round(a.elevation_gain_m)} m`);
  if (a.rpe) parts.push(`RPE ${a.rpe}`);
  const notes = short(a.notes);
  if (notes) parts.push(`notatka: ${notes}`);
  return `- ${parts.join(", ")}`;
}

function planLine(day: PlanDayRow, raceName: string | null): string {
  const headline = planDayHeadline(day, raceName);
  const parts = [`${day.day}: ${headline.text || "trening"}`];
  if (headline.km !== null) parts.push(`${formatKm(headline.km * 1000)} km`);
  if (headline.catalog) parts.push(`jednostka ${headline.catalog.code}`);
  if (day.hr_limit) parts.push(`limit tętna ${day.hr_limit}`);
  parts.push(PLAN_STATUS[day.status] ?? day.status);
  return `- ${parts.join(", ")}`;
}

function raceLine(race: RaceRow): string {
  const parts = [`${race.race_date}: ${race.name}`, `${formatKm(race.distance_m)} km`, `priorytet ${race.priority}`];
  if (race.goal_time_s) parts.push(`cel ${formatDuration(race.goal_time_s)}`);
  if (race.predicted_time_s) parts.push(`prognoza aplikacji ${formatDuration(race.predicted_time_s)}`);
  return `- ${parts.join(", ")}`;
}

function goalLine(goal: GoalRow): string {
  const parts = [`${GOAL_KINDS[goal.kind] ?? goal.kind}: cel ${goal.target_value}`];
  if (goal.start_value !== null) parts.push(`start ${goal.start_value}`);
  if (goal.rate_pct_per_week !== null) parts.push(`tempo ${goal.rate_pct_per_week}% masy na tydzień`);
  parts.push(`od ${goal.start_date}`);
  return `- ${parts.join(", ")}`;
}

function wellnessLines(rows: WellnessDay[], today: string): string[] {
  const mean = (values: number[]) => (values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null);
  const week = rows.filter((r) => r.day > addDays(today, -7));
  const avg = (pick: (r: WellnessDay) => number | null) => mean(week.map(pick).filter((v): v is number => v !== null));
  const lines: string[] = [];
  const weight = latestWeight(rows, today);
  if (weight !== null) {
    const trend = weightTrend(rows, today, CONTEXT_HISTORY_DAYS);
    const change = trend.changeKg !== null ? `, zmiana w ${CONTEXT_HISTORY_DAYS} dni: ${trend.changeKg > 0 ? "+" : ""}${trend.changeKg} kg` : "";
    lines.push(`- Masa ciała: ${weight} kg${change}`);
  }
  const sleep = avg((r) => r.sleep_minutes);
  if (sleep !== null) lines.push(`- Sen (średnia z 7 dni): ${formatDuration(Math.round(sleep) * 60).replace(/:00$/, "")} h`);
  const rhr = avg((r) => r.resting_hr);
  if (rhr !== null) lines.push(`- Tętno spoczynkowe (średnia z 7 dni): ${Math.round(rhr)}`);
  const hrv = avg((r) => r.hrv_ms);
  if (hrv !== null) lines.push(`- HRV (średnia z 7 dni): ${Math.round(hrv)} ms`);
  const steps = avg((r) => r.steps);
  if (steps !== null) lines.push(`- Kroki (średnia z 7 dni): ${Math.round(steps)}`);
  return lines;
}

export interface OwnContextOptions extends CollectionOptions {
  /** Zgody art. 9 (brak = brak zgody): bez `health_data` nie ma wagi, snu, tętna spoczynkowego, HRV ani celów zdrowotnych. */
  granted?: GrantedConsents;
}

/**
 * Podsumowanie własnych danych jako tekst do rozmowy z AI. `today` = "YYYY-MM-DD" (Europe/Warsaw).
 * Moduły, których użytkownik nie używa, są po prostu pomijane.
 */
export async function loadOwnContext(store: KeyValueStore, today: string, options: OwnContextOptions = {}): Promise<string> {
  const { granted = {}, ...collection } = options;
  const has = (name: string) => hasCollection(store, name, collection.prefix);
  const from = addDays(today, -(CONTEXT_HISTORY_DAYS - 1));
  const sections: string[] = [];

  {
    // Strefy mogą istnieć bez profilu (i odwrotnie) — czytamy je niezależnie.
    const profiles = createProfileRepo(store, collection);
    const profile = (await has("profiles")) ? await profiles.get() : null;
    const zones = (await has("athlete_zones")) ? await profiles.current(today) : null;
    const lines: string[] = [];
    if (profile?.level) lines.push(`- Poziom treningowy w aplikacji: ${profile.level}`);
    const t10k = zones ? readPaceZones(zones.pace_zones).t10k : null;
    if (t10k) lines.push(`- Tempo na 10 km z profilu (T10K): ${formatPace(t10k)}/km`);
    // Wyniki badań wpisane przez trenera (zones_write) nie trafiają do AI: zgoda sportowca obejmuje tylko trenera.
    // Własna wersja po starcie przenosi wartości z poprzedniej, więc odpada też liczba taka sama jak w wersji od trenera.
    const byCoach = zones ? (await profiles.history()).filter(isCoachVersion) : [];
    const own = (key: "hr_max" | "lthr") => (zones && !isCoachVersion(zones) && !byCoach.some((row) => row[key] === zones[key]) ? zones[key] : null);
    const hrMax = own("hr_max");
    const lthr = own("lthr");
    if (hrMax) lines.push(`- Tętno maksymalne: ${hrMax}`);
    if (lthr) lines.push(`- Tętno progowe (LTHR): ${lthr}`);
    if (lines.length) sections.push(`Profil\n${lines.join("\n")}`);
  }

  const races = (await has("races")) ? await createRacesRepo(store, collection).upcoming(today) : [];
  if (races.length) sections.push(`Najbliższe starty\n${races.slice(0, 5).map(raceLine).join("\n")}`);

  if (await has("plan_days")) {
    const weekStart = startOfWeek(today);
    const days = await createPlanRepo(store, collection).listRange(weekStart, addDays(weekStart, 13));
    const raceNames = new Map(races.map((race) => [race.id, race.name]));
    if (days.length) {
      const lines = days.map((day) => planLine(day, day.race_id ? (raceNames.get(day.race_id) ?? null) : null));
      sections.push(`Plan: bieżący i następny tydzień (od ${weekStart})\n${lines.join("\n")}`);
    }
  }

  if (await has("activities")) {
    const all = await createActivitiesRepo(store, collection).list();
    const recent = all.filter((a) => !isStravaRow(a) && a.local_date >= from && a.local_date <= today);
    if (recent.length) {
      const runs = recent.filter((a) => RUN_SPORTS.has(a.sport));
      const weeks = groupByWeek(runs).map(
        (week) => `- tydzień od ${week.weekStart}: ${formatKm(week.distanceM, 1)} km biegu, ${week.count} tr., ${formatDuration(week.durationS)}`,
      );
      if (weeks.length) sections.push(`Bieganie tygodniami (ostatnie ${CONTEXT_HISTORY_DAYS} dni)\n${weeks.join("\n")}`);
      const shown = recent.slice(0, CONTEXT_MAX_ACTIVITIES);
      const more = recent.length > shown.length ? `\n(pokazano ${shown.length} najnowszych z ${recent.length})` : "";
      sections.push(`Treningi z ostatnich ${CONTEXT_HISTORY_DAYS} dni, od najnowszego\n${shown.map(activityLine).join("\n")}${more}`);
    }
  }

  if (await has("goals")) {
    const goals = (await createGoalsRepo(store, collection).active()).filter((goal) => consentAllows(granted, "goals", goal));
    if (goals.length) sections.push(`Aktywne cele\n${goals.map(goalLine).join("\n")}`);
  }

  if (granted.health_data === true && (await has("wellness_days"))) {
    const rows = (await createWellnessRepo(store, collection).range(from, today)).filter((row) => !isStravaRow(row));
    const lines = wellnessLines(rows, today);
    if (lines.length) sections.push(`Regeneracja i ciało\n${lines.join("\n")}`);
  }

  return sections.join("\n\n");
}
