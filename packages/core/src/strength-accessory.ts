// Strength: accessory / mobility block — a loose list below the weeks ("clamshells 3x12 na stronę", "deska 2x 80\"").
// In local mode the block is one session per week with the reserved label below, so it needs no new table
// (plan: docs/plans/strength-training.md §7 phase 4, issue #2025). Pure functions; the raw text is never lost.

/** Reserved session label of the accessory block of a week. */
export const ACCESSORY_LABEL = "AKC";

export function isAccessoryLabel(label: string): boolean {
  return label.trim().toUpperCase() === ACCESSORY_LABEL;
}

export interface AccessoryLine {
  exercise: string;
  /** Number of sets, or null when the line gave none. */
  sets: number | null;
  /** Reps or duration exactly as written: `12`, `8+8`, `80"`, `45s`. Empty when absent. */
  repsText: string;
  /** Trailing words such as `na stronę`; becomes the coach comment. */
  note: string;
}

// `<name> <sets>x<reps> [note]`, e.g. `clamshells 3x12 na stronę`, `deska 2x 80"`, `most biodrowy 3 x 10`.
const LINE = /^(.*?)\s*(\d{1,2})\s*[x×]\s*(\d{1,3}(?:\s*\+\s*\d{1,3})?\s*(?:["”″]|s\b|sek\b|m\b)?)\s*(.*)$/i;

/** Parses one accessory line; null when it is blank. A line without `NxM` is kept whole as the exercise name. */
export function parseAccessoryLine(text: string): AccessoryLine | null {
  const line = text.trim();
  if (line === "") return null;
  const m = LINE.exec(line);
  if (m === null || (m[1] ?? "").trim() === "") return { exercise: line, sets: null, repsText: "", note: "" };
  const sets = Number(m[2]);
  return {
    exercise: (m[1] ?? "").trim(),
    sets: sets > 0 ? sets : null,
    repsText: (m[3] ?? "").replace(/\s+/g, "").replace(/[”″]/g, '"'),
    note: (m[4] ?? "").trim(),
  };
}

/** Inverse for display: `clamshells 3 × 12 · na stronę`. */
export function formatAccessoryLine(line: Pick<AccessoryLine, "exercise" | "sets" | "repsText" | "note">): string {
  const load = line.sets !== null && line.repsText !== "" ? `${line.sets} × ${line.repsText}` : line.sets !== null ? `${line.sets} serie` : line.repsText;
  return [line.exercise, load, line.note].filter((x) => x !== "").join(" · ");
}
