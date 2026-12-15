// Per-day summary of the athlete's own strength log (for the combined daily CSV export). Pure, no I/O.
// Day = Europe/Warsaw local day of `loggedAt` (never toISOString().slice(0, 10)). Skipped exercises count for nothing.

import { warsawLocalDate } from "./activity-model";
import { type StrengthExerciseLog, type StrengthPrescription, doneVolume } from "./strength";

export interface StrengthDay {
  day: string; // YYYY-MM-DD
  /** distinct sessions with at least one exercise logged that day (not skipped) */
  sessions: number;
  sets: number;
  tonnageKg: number;
}

export interface StrengthDayInput {
  prescriptions: readonly StrengthPrescription[];
  logs: readonly StrengthExerciseLog[];
}

/** One entry per local day that has at least one ticked set, oldest first. Logs with an unreadable timestamp are ignored. */
export function strengthDays(inputs: readonly StrengthDayInput[]): StrengthDay[] {
  const byDay = new Map<string, { sessionIds: Set<string>; rx: StrengthPrescription[]; logs: StrengthExerciseLog[] }>();
  for (const { prescriptions, logs } of inputs) {
    for (const log of logs) {
      if (log.status === "skipped") continue;
      const rx = prescriptions.find((p) => p.id === log.prescriptionId);
      if (!rx) continue;
      let day: string;
      try {
        day = warsawLocalDate(log.loggedAt);
      } catch {
        continue;
      }
      const entry = byDay.get(day) ?? { sessionIds: new Set<string>(), rx: [], logs: [] };
      entry.rx.push(rx);
      entry.logs.push(log);
      entry.sessionIds.add(rx.sessionId);
      byDay.set(day, entry);
    }
  }
  const days: StrengthDay[] = [];
  for (const [day, e] of byDay) {
    const volume = doneVolume(e.rx, e.logs);
    if (volume.sets === 0) continue;
    days.push({ day, sessions: e.sessionIds.size, sets: volume.sets, tonnageKg: Math.round(volume.tonnageKg) });
  }
  return days.sort((a, b) => a.day.localeCompare(b.day));
}
