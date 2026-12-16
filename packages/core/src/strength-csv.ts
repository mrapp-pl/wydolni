// Strength log export to CSV: one row per ticked set (issue #2108). Opens in Excel and Google Sheets.
// Polish Excel conventions as in activity-csv: ";" separator, decimal comma, UTF-8 BOM, formula-safe text cells.
// "As planned" sets (null values on a set log) are filled from the prescription, the same rule as doneVolume.
import { warsawLocalDate } from "./activity-model";
import { csvText } from "./activity-csv";
import {
  comparePlanVsDone,
  plannedSets,
  type PlanComparison,
  type PlannedSet,
  type StrengthExerciseLog,
  type StrengthPrescription,
  type StrengthSide,
} from "./strength";

export const STRENGTH_CSV_HEADER = [
  "data",
  "plan",
  "tydzień",
  "trening",
  "ćwiczenie",
  "seria",
  "strona",
  "plan: powtórzenia",
  "plan: ciężar (kg)",
  "plan: RIR",
  "wykonane: powtórzenia",
  "wykonane: ciężar (kg)",
  "wykonane: RIR",
  "status",
  "zamiennik",
  "notatka sportowca",
  "odpowiedź trenera",
] as const;

const STATUS: Record<Exclude<PlanComparison, "pending">, string> = {
  as_planned: "zgodnie z planem",
  changed: "zmienione",
  skipped: "pominięte",
  substituted: "zamiennik",
};
const SIDE: Record<StrengthSide, string> = { left: "L", right: "P" };

export interface StrengthCsvItem {
  programTitle: string;
  week: number;
  sessionLabel: string;
  prescription: StrengthPrescription;
  log: StrengthExerciseLog | null;
}

const SEP = ";";

function num(v: number | null | undefined): string {
  return v === null || v === undefined || !Number.isFinite(v) ? "" : String(Math.round(v * 100) / 100).replace(".", ",");
}

/** Reps or distance as one cell: `8` or `20 m`. */
function amount(reps: number | null, distanceM: number | null): string {
  if (distanceM !== null) return `${num(distanceM)} m`;
  return num(reps);
}

function dayOf(iso: string): string {
  return Number.isFinite(Date.parse(iso)) ? warsawLocalDate(iso) : "";
}

/**
 * CSV of the user's own strength log, oldest first. Exercises without a log are left out; a skipped exercise (or a
 * substitute without ticked sets) is one row with its status; a log with only a note and no ticked set is one row too,
 * so notes are never lost. Returns the header only when nothing was logged.
 */
export function strengthLogCsv(items: readonly StrengthCsvItem[]): string {
  type Line = { key: (string | number)[]; cells: string[] };
  const out: Line[] = [];
  for (const it of items) {
    const { prescription: rx, log } = it;
    if (log === null) continue;
    const day = dayOf(log.loggedAt);
    const cmp = comparePlanVsDone(rx, log);
    const status = cmp.status === "pending" ? "" : STATUS[cmp.status];
    const base = [day, csvText(it.programTitle.trim()), String(it.week), csvText(it.sessionLabel.trim()), csvText(rx.exercise.trim())];
    const tail = [status, csvText(log.status === "substituted" ? log.substitute.trim() : ""), csvText(log.athleteNote.trim()), csvText(log.coachReply.trim())];
    const sortKey = (setNo: number, side: StrengthSide | null) => [day, it.programTitle, it.week, it.sessionLabel, rx.position, setNo, side === "right" ? 1 : 0];
    const done = log.status === "skipped" ? [] : [...log.sets].filter((s) => s.done).sort((a, b) => a.setNo - b.setNo || (a.side === "right" ? 1 : 0) - (b.side === "right" ? 1 : 0));
    if (done.length === 0) {
      out.push({ key: sortKey(0, null), cells: [...base, "", "", "", "", "", "", "", "", ...tail] });
      continue;
    }
    const pool: PlannedSet[] = plannedSets(rx);
    for (const set of done) {
      const idx = pool.findIndex((p) => p.side === set.side);
      const plan = idx === -1 ? undefined : pool.splice(idx, 1)[0];
      const planAmount = plan ? amount(plan.reps, plan.distanceM) : "";
      const doneAmount = amount(set.repsDone ?? plan?.reps ?? null, set.distanceM ?? plan?.distanceM ?? null);
      out.push({
        key: sortKey(set.setNo, set.side),
        cells: [
          ...base,
          String(set.setNo),
          set.side === null ? "" : SIDE[set.side],
          planAmount,
          num(plan?.loadKg),
          num(plan?.rir),
          doneAmount,
          num(set.loadKg ?? plan?.loadKg),
          num(set.rir ?? plan?.rir),
          ...tail,
        ],
      });
    }
  }
  out.sort((a, b) => {
    for (let i = 0; i < a.key.length; i++) {
      const x = a.key[i]!, y = b.key[i]!;
      if (x === y) continue;
      return typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    }
    return 0;
  });
  const lines = [STRENGTH_CSV_HEADER.join(SEP), ...out.map((l) => l.cells.join(SEP))];
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** True when the CSV has at least one data row. */
export const strengthCsvHasRows = (csv: string): boolean => csv.split("\r\n").length > 2;
