// One imported strength session and how it becomes stored rows. Kept apart from ./strength-history-csv, which brings the
// file parser and the exercise catalogue: the strength repository loads on every panel page and needs only this part.
import { warsawDateTimeToIso } from "./activity-model";
import { daysBetween, startOfWeek } from "./calendar";

export interface HistorySet {
  reps: number | null;
  /** kg, rounded to 0.25 kg after a lbs conversion */
  loadKg: number | null;
  /** from RPE as 10 − RPE (RPE 6–10 only), null without RPE */
  rir: number | null;
  distanceM: number | null;
}

export interface HistoryExercise {
  name: string;
  catalogKey: string | null;
  sets: HistorySet[];
}

export interface HistorySession {
  /** local day YYYY-MM-DD */
  date: string;
  workout: string;
  exercises: HistoryExercise[];
}

export interface HistoryPrescription {
  exercise: string;
  catalogKey: string | null;
  /** reps of the first set ("8"), or its distance ("40m"); "" when neither is known */
  repsText: string;
  sets: number;
  /** heaviest load of the exercise ("100 kg"), "" for bodyweight */
  loadText: string;
}

const kgText = (kg: number) => `${String(Math.round(kg * 100) / 100).replace(".", ",")} kg`;

/** How an imported exercise reads as a prescription row (the plan side of the logged history). */
export function historyPrescription(e: HistoryExercise): HistoryPrescription {
  const first = e.sets.find((s) => s.reps !== null || s.distanceM !== null);
  const loads = e.sets.map((s) => s.loadKg).filter((x): x is number => x !== null);
  return {
    exercise: e.name.slice(0, 120),
    catalogKey: e.catalogKey,
    repsText: first?.reps != null && first.reps > 0 ? String(first.reps) : first?.distanceM != null ? `${first.distanceM}m` : "",
    sets: e.sets.length,
    loadText: loads.length > 0 ? kgText(Math.max(...loads)) : "",
  };
}

/** Week number of `date` counted from the week of the first imported day (1-based, Monday weeks). */
export function historyWeekNumber(firstDate: string, date: string): number {
  return Math.floor(daysBetween(startOfWeek(firstDate), date) / 7) + 1;
}

/** Timestamp stored as `logged_at` for an imported day: noon in Warsaw (keeps the day in any time zone shown). */
export function historyLoggedAt(date: string): string {
  return warsawDateTimeToIso(date, "12:00") ?? `${date}T11:00:00.000Z`;
}
