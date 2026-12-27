// „Mała wygrana”: jedno zdanie sukcesu po treningu, liczone wyłącznie względem siebie (bez porównań z innymi,
// bez oceny tempa, bez słów medycznych). Tylko dane własne — wiersze ze Stravy są pomijane. Tydzień wg calendar.ts.

import { addDays, daysBetween, startOfWeek } from "./calendar";
import { isDistanceRecord, type RecordActivity } from "./records";
import { weekStreak } from "./week-recap";

export type WinKind = "first_activity" | "distance_record" | "longest_session" | "comeback" | "week_count" | "streak_milestone" | "climb_record";

export interface SmallWin {
  kind: WinKind;
  /** mniejsza liczba = ważniejsze (pierwsze na liście) */
  priority: number;
  /** zdanie PL, zawsze pozytywne lub neutralne */
  message: string;
  /** liczba pomocnicza (np. numer treningu w tygodniu, dni przerwy) */
  value?: number;
}

/** Długości serii tygodni (z rzędu), które świętujemy. */
export const STREAK_MILESTONES: readonly number[] = [4, 8, 12, 26, 52];

/** Przerwa (dni) od ostatniego treningu, od której pokazujemy „powrót”. */
export const COMEBACK_MIN_DAYS = 14;

/** „Najwięcej w górę” (#2231): okno porównania, minimum biegów z przewyższeniem w oknie i próg wygranej. */
export const CLIMB_WIN = { weeks: 12, minRuns: 3, minGainM: 100 } as const;

const own = (a: RecordActivity) => a.source !== "strava";
/** Metry w górę biegu na zewnątrz; null dla marszu, bieżni i innych sportów oraz bez danych (zapisane 0 m = brak danych). */
const runGain = (a: RecordActivity): number | null => {
  const g = a.elevation_gain_m;
  return (a.sport === "run" || a.sport === "trail_run") && typeof g === "number" && Number.isFinite(g) && g > 0 ? g : null;
};

/**
 * Zwycięstwa aktywności `activity` względem własnej `history` (bez niej samej), od najważniejszego.
 * Aktywność ze Stravy → pusta lista. Remis z dotychczasowym rekordem nie jest wygraną.
 */
export function detectWins(history: readonly RecordActivity[], activity: RecordActivity): SmallWin[] {
  if (!own(activity)) return [];
  const before = history.filter((h) => own(h) && h.id !== activity.id && h.started_at < activity.started_at);
  const wins: SmallWin[] = [];

  if (before.length === 0) {
    return [{ kind: "first_activity", priority: 0, message: "Pierwszy trening w dzienniku — świetny początek!" }];
  }

  if (activity.distance_m && activity.distance_m > 0 && isDistanceRecord(activity, [...before, activity])) {
    wins.push({ kind: "distance_record", priority: 1, message: "Nowy rekord na tym dystansie — gratulacje!" });
  }

  const longest = (pick: (a: RecordActivity) => number | null) => {
    const mine = pick(activity);
    if (mine === null || mine <= 0) return false;
    return before.every((h) => (pick(h) ?? 0) < mine);
  };
  if (longest((a) => a.distance_m) || longest((a) => a.duration_s)) {
    wins.push({ kind: "longest_session", priority: 2, message: "Najdłuższy trening do tej pory!" });
  }

  // Bieg z największym przewyższeniem od CLIMB_WIN.weeks tygodni (porównanie tylko z biegami, które mają przewyższenie).
  const gain = runGain(activity);
  if (gain !== null && gain >= CLIMB_WIN.minGainM) {
    const from = addDays(activity.local_date, -7 * CLIMB_WIN.weeks);
    const others = before.flatMap((h) => (h.local_date > from ? (runGain(h) ?? []) : []));
    if (others.length >= CLIMB_WIN.minRuns && others.every((g) => g < gain)) {
      const m = Math.round(gain);
      wins.push({ kind: "climb_record", priority: 2.7, message: `Najwięcej w górę od ${CLIMB_WIN.weeks} tygodni — ${m} m!`, value: m });
    }
  }

  const last = before.reduce((max, h) => (h.local_date > max ? h.local_date : max), before[0]!.local_date);
  const gap = daysBetween(last, activity.local_date);
  if (gap >= COMEBACK_MIN_DAYS) {
    wins.push({ kind: "comeback", priority: 3, message: `Wracasz po ${gap} dniach — dobrze, że jesteś!`, value: gap });
  }

  const weekStart = startOfWeek(activity.local_date);
  const inWeek = before.filter((h) => startOfWeek(h.local_date) === weekStart).length + 1;
  if (inWeek >= 2) {
    wins.push({ kind: "week_count", priority: 4, message: `${inWeek}. trening w tym tygodniu.`, value: inWeek });
  }

  // Pierwszy trening tygodnia, który domyka serię o okrągłej długości (raz na kamień milowy).
  if (before.every((h) => startOfWeek(h.local_date) !== weekStart)) {
    const streak = weekStreak([...before.map((h) => h.local_date), activity.local_date], activity.local_date);
    if (STREAK_MILESTONES.includes(streak)) {
      wins.push({ kind: "streak_milestone", priority: 2.5, message: `${streak}. tydzień z rzędu — świetna regularność!`, value: streak });
    }
  }

  return wins.sort((a, b) => a.priority - b.priority);
}

/** Najważniejsze zwycięstwo aktywności o danym `activityId` na tle całej listy; `null`, gdy brak aktywności lub zwycięstwa. */
export function topWinFor(all: readonly RecordActivity[], activityId: string): SmallWin | null {
  const current = all.find((a) => a.id === activityId);
  if (!current) return null;
  return detectWins(all, current)[0] ?? null;
}
