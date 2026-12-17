// Strength training: rows pasted from Excel / Google Sheets into the coach's grid, and per-row notation checks.
// Pure functions; text that cannot be parsed is kept as typed (never "corrected"). Plan: docs/plans/strength-training.md §6.
import { parseLoad, parseReps, parseRir, parseRest, parseSets, parseTempo } from "./strength-notation";

/** Column order of the grid (and of a pasted block). */
export const GRID_FIELDS = ["exercise", "repsText", "sets", "rir", "tempo", "restText", "loadText", "coachComment", "videoUrl"] as const;
export type GridField = (typeof GRID_FIELDS)[number];
export type GridRow = Record<GridField, string>;

export function emptyGridRow(): GridRow {
  return { exercise: "", repsText: "", sets: "", rir: "", tempo: "", restText: "", loadText: "", coachComment: "", videoUrl: "" };
}

/** Splits tab-separated clipboard text into cells; handles quoted cells (Excel quotes cells with line breaks or tabs). */
export function splitClipboard(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === "\t") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const HEADER_WORDS = new Set(["ćwiczenie", "cwiczenie", "exercise", "ćwiczenia"]);

/**
 * Rows for the grid from pasted text. A leading header row (first cell "Ćwiczenie"/"Exercise") is dropped, fully empty
 * lines are skipped, missing trailing cells are empty and cells beyond the last column are ignored.
 */
export function parsePastedRows(text: string): GridRow[] {
  const raw = splitClipboard(text);
  const first = raw[0]?.[0]?.trim().toLowerCase();
  const body = first !== undefined && HEADER_WORDS.has(first) ? raw.slice(1) : raw;
  const out: GridRow[] = [];
  for (const cells of body) {
    if (cells.every((c) => c.trim() === "")) continue;
    const row = emptyGridRow();
    GRID_FIELDS.forEach((field, i) => {
      row[field] = (cells[i] ?? "").trim();
    });
    out.push(row);
  }
  return out;
}

/** Fields whose notation could not be read (the grid marks them; the text stays untouched). */
export function invalidFields(row: Pick<GridRow, "repsText" | "sets" | "rir" | "tempo" | "restText" | "loadText">): GridField[] {
  const bad: GridField[] = [];
  if (parseReps(row.repsText).parsed === null) bad.push("repsText");
  if (parseSets(row.sets).parsed === null) bad.push("sets");
  if (parseRir(row.rir).parsed === null) bad.push("rir");
  if (parseTempo(row.tempo).parsed === null) bad.push("tempo");
  if (parseRest(row.restText).parsed === null) bad.push("restText");
  if (parseLoad(row.loadText).parsed === null) bad.push("loadText");
  return bad;
}

/** Sets column text to the integer the data layer stores, or null when empty / not a plain number. */
export function setsToNumber(text: string): number | null {
  const parsed = parseSets(text).parsed;
  return parsed?.kind === "sets" ? parsed.count : null;
}

/** Only http(s) links are shown as links (a pasted `javascript:` value stays plain text). */
export function safeVideoUrl(text: string): string | null {
  const t = text.trim();
  if (t === "") return null;
  try {
    const u = new URL(t);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Returns a copy of `ids` with `id` moved by `delta` places; the same array when the move is not possible. */
export function moveId(ids: readonly string[], id: string, delta: number): readonly string[] {
  const at = ids.indexOf(id);
  const to = at + delta;
  if (at < 0 || delta === 0 || to < 0 || to >= ids.length) return ids;
  const next = ids.slice();
  next.splice(at, 1);
  next.splice(to, 0, id);
  return next;
}

export type GridKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight" | "Enter" | "ShiftEnter";

/**
 * Where the focus goes from cell (row, col) of a rows × GRID_FIELDS grid for a key; null at an edge (stay put).
 * Left/right wrap to the neighbouring row only when `wrap` is set (the caret was at the cell's end).
 */
export function gridTarget(key: GridKey, at: { row: number; col: number }, rows: number, wrap = true): { row: number; col: number } | null {
  const cols = GRID_FIELDS.length;
  const { row, col } = at;
  let next: { row: number; col: number };
  switch (key) {
    case "ArrowUp":
    case "ShiftEnter": next = { row: row - 1, col }; break;
    case "ArrowDown":
    case "Enter": next = { row: row + 1, col }; break;
    case "ArrowLeft": next = col > 0 ? { row, col: col - 1 } : wrap ? { row: row - 1, col: cols - 1 } : { row: -1, col }; break;
    case "ArrowRight": next = col < cols - 1 ? { row, col: col + 1 } : wrap ? { row: row + 1, col: 0 } : { row: rows, col }; break;
  }
  return next.row < 0 || next.row >= rows ? null : next;
}
