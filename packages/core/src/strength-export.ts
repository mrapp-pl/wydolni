// Export of a strength program to a spreadsheet grid in the layout the importer reads (strength-import.ts):
// `Tydzień N` / `Trening X` label rows, a header row, one row per exercise, a blank row. Logged results go in extra
// columns to the right, which the importer ignores, so the file can be edited and imported back (issue #2096).
// Pure: building the .xlsx bytes lives in packages/data. Raw notation text is written exactly as typed.
import { formatAccessoryLine } from "./strength-accessory";
import { formatKg } from "./strength-notation";
import {
  comparePlanVsDone,
  plannedSets,
  type PlanComparison,
  type StrengthExerciseLog,
  type StrengthPrescription,
  type StrengthSide,
} from "./strength";

/** One cell: text, or a number (sets) so the spreadsheet does not flag "number stored as text". */
export type ExportCell = string | number;
export type ExportRow = ExportCell[];

export interface ExportItem {
  prescription: StrengthPrescription;
  log: StrengthExerciseLog | null;
}
export interface ExportSession {
  week: number;
  label: string;
  items: readonly ExportItem[];
}

/** Texts outside the import format (from the translation files). */
export interface StrengthExportLabels {
  status: string;
  done: string;
  athleteNote: string;
  coachReply: string;
  statusText: (status: Exclude<PlanComparison, "pending">) => string;
  side: (side: StrengthSide) => string;
  substitute: (name: string) => string;
  accessoryTitle: (week: number) => string;
}

/** Header words of the import format — the importer recognises exactly these columns. Kept in one place. */
export const STRENGTH_SHEET_HEADERS = ["Ćwiczenie", "Powtórzenia", "Serie", "RIR", "Tempo", "Przerwa", "Ciężar", "Komentarz"] as const;

export const weekLabelText = (week: number): string => `Tydzień ${week}`;
export const sessionLabelText = (label: string): string => `Trening ${label.trim()}`;

/** Coach comment with the video link appended when the comment does not already contain it (the importer reads the link from the comment). */
export function commentWithVideo(rx: Pick<StrengthPrescription, "coachComment" | "videoUrl">): string {
  const comment = rx.coachComment.trim();
  const video = rx.videoUrl.trim();
  if (video === "" || comment.includes(video)) return comment;
  return comment === "" ? video : `${comment} ${video}`;
}

/**
 * What was actually done, one entry per ticked set: `40 kg × 10, 40 kg × 10` (unilateral: `L 8, P 8`).
 * A `null` value on a set log means "as planned", so it is filled from the prescription.
 */
export function doneSetsText(rx: StrengthPrescription, log: StrengthExerciseLog | null, labels: Pick<StrengthExportLabels, "side" | "substitute">): string {
  if (log === null || log.status === "skipped") return "";
  const pool = plannedSets(rx);
  const parts: string[] = [];
  for (const set of [...log.sets].filter((s) => s.done).sort((a, b) => a.setNo - b.setNo || sideOrder(a.side) - sideOrder(b.side))) {
    const idx = pool.findIndex((p) => p.side === set.side);
    const plan = idx === -1 ? undefined : pool.splice(idx, 1)[0];
    const reps = set.repsDone ?? plan?.reps ?? null;
    const distance = set.distanceM ?? plan?.distanceM ?? null;
    const load = set.loadKg ?? plan?.loadKg ?? null;
    const amount = distance !== null ? `${distance} m` : reps !== null ? String(reps) : "";
    const body = load !== null ? (amount === "" ? formatKg(load) : `${formatKg(load)} × ${amount}`) : amount;
    if (body === "") continue;
    parts.push(set.side === null ? body : `${labels.side(set.side)} ${body}`);
  }
  const text = parts.join(", ");
  if (log.status !== "substituted" || log.substitute.trim() === "") return text;
  const sub = labels.substitute(log.substitute.trim());
  return text === "" ? sub : `${sub}: ${text}`;
}

function sideOrder(side: StrengthSide | null): number {
  return side === "right" ? 1 : 0;
}

/** Grid of a whole program: sessions in week/label order, then the accessory lists (the importer skips them). */
export function strengthProgramGrid(
  sessions: readonly ExportSession[],
  accessory: readonly ExportSession[],
  labels: StrengthExportLabels,
): ExportRow[] {
  const rows: ExportRow[] = [];
  const header: ExportRow = [...STRENGTH_SHEET_HEADERS, labels.status, labels.done, labels.athleteNote, labels.coachReply];
  const ordered = [...sessions].sort((a, b) => a.week - b.week || a.label.localeCompare(b.label));
  for (const s of ordered) {
    const items = s.items.filter((i) => i.prescription.exercise.trim() !== "");
    if (items.length === 0) continue;
    rows.push([weekLabelText(s.week)], [sessionLabelText(s.label)], header);
    for (const { prescription: rx, log } of items) {
      const cmp = comparePlanVsDone(rx, log);
      rows.push([
        rx.exercise.trim(),
        rx.repsText.trim(),
        rx.sets ?? "",
        rx.rir.trim(),
        rx.tempo.trim(),
        rx.restText.trim(),
        rx.loadText.trim(),
        commentWithVideo(rx),
        cmp.status === "pending" ? "" : labels.statusText(cmp.status),
        doneSetsText(rx, log, labels),
        log?.athleteNote.trim() ?? "",
        log?.coachReply.trim() ?? "",
      ]);
    }
    rows.push([]);
  }
  for (const a of [...accessory].sort((x, y) => x.week - y.week)) {
    const lines = a.items
      .filter((i) => i.prescription.exercise.trim() !== "")
      .map(({ prescription: rx }) => formatAccessoryLine({ exercise: rx.exercise, sets: rx.sets, repsText: rx.repsText, note: rx.coachComment.trim() }));
    if (lines.length === 0) continue;
    rows.push([labels.accessoryTitle(a.week)], ...lines.map((l) => [l]), []);
  }
  while (rows.length > 0 && rows[rows.length - 1]?.length === 0) rows.pop();
  return rows;
}

/** File name: `silownia-<title>.xlsx` with a safe ASCII slug (Polish letters folded). */
export function strengthExportFileName(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[łŁ]/g, "l")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return `silownia-${slug === "" ? "plan" : slug}.xlsx`;
}
