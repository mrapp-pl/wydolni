// Import of a coach spreadsheet (plan docs/plans/strength-training.md §1, §6): turns a plain cell grid into a program
// draft. Pure: reading the .xlsx file itself lives in packages/data. Raw cell text is kept as typed (never "corrected");
// notation problems are only reported, so the preview can show them.
import { invalidFields, safeVideoUrl, setsToNumber, type GridField } from "./strength-paste";

/** A sheet as rows of cell text (empty string for an empty cell). */
export type CellGrid = readonly (readonly string[])[];
/** Cell comments keyed by A1 address, e.g. `D12` → "zrobiłem na maszynie". */
export type CellComments = ReadonlyMap<string, string>;

export interface ImportedExercise {
  exercise: string;
  repsText: string;
  sets: number | null;
  rir: string;
  tempo: string;
  restText: string;
  loadText: string;
  coachComment: string;
  videoUrl: string;
  /** Comment on the load (or exercise) cell: the athlete's report from the spreadsheet. */
  athleteNote: string;
  /** Fields whose notation could not be parsed (kept as typed). */
  invalid: GridField[];
}
export interface ImportedSession {
  week: number;
  label: string;
  exercises: ImportedExercise[];
}
export interface ImportIssue {
  /** A1 address or sheet-level problem. */
  where: string;
  kind: "no_blocks" | "no_week" | "no_session" | "bad_sets" | "bad_notation" | "bad_video";
}
export interface ImportDraft {
  sessions: ImportedSession[];
  weeks: number;
  exerciseCount: number;
  issues: ImportIssue[];
}

type Column = "exercise" | "repsText" | "sets" | "rir" | "tempo" | "restText" | "loadText" | "coachComment";

const HEADERS: Array<[Column, RegExp]> = [
  ["exercise", /^(ćwiczenie|cwiczenie|exercise|nazwa)\b/i],
  ["repsText", /^(powt|reps|rep\b|liczba powt)/i],
  ["sets", /^(serie|serii|seria|sets|set\b)/i],
  ["rir", /^(rir|intensywno|rpe)/i],
  ["tempo", /^tempo/i],
  ["restText", /^(przerwa|przerwy|rest|odpoczynek)/i],
  ["loadText", /^(ciężar|ciezar|obciążenie|obciazenie|load|kg\b)/i],
  ["coachComment", /^(komentarz|uwagi|opis|comment|notes?)/i],
];

const WEEK = /(?:tydzie[nń]|tydz\.?|week)\s*(\d{1,2})\b/i;
const SESSION = /(?:trening|sesja|session|dzień|dzien)\s*([A-Za-z0-9]{1,2})\b/i;

/** A1 address of a zero-based row and column. */
export function cellAddress(row: number, col: number): string {
  let letters = "";
  for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) letters = String.fromCharCode(65 + ((n - 1) % 26)) + letters;
  return `${letters}${row + 1}`;
}

// Coaches often write „ilość powtórzeń”, „liczba serii” — the count word in front says nothing about the column.
const COUNT_PREFIX = /^(?:ilość|ilosc|liczba|l\.)\s*/i;

function matchHeader(text: string): Column | null {
  const t = text.trim().replace(COUNT_PREFIX, "");
  for (const [column, re] of HEADERS) if (re.test(t)) return column;
  return null;
}

interface Block {
  headerRow: number;
  from: number;
  to: number; // exclusive
  columns: Map<Column, number>;
}

function findBlocks(grid: CellGrid): Block[] {
  const blocks: Block[] = [];
  for (let r = 0; r < grid.length; r++) {
    const row = grid[r] ?? [];
    const starts: number[] = [];
    for (let c = 0; c < row.length; c++) if (matchHeader(row[c] ?? "") === "exercise") starts.push(c);
    for (const [i, from] of starts.entries()) {
      const to = starts[i + 1] ?? row.length;
      const columns = new Map<Column, number>();
      for (let c = from; c < to; c++) {
        const col = matchHeader(row[c] ?? "");
        if (col && !columns.has(col)) columns.set(col, c);
      }
      blocks.push({ headerRow: r, from, to, columns });
    }
  }
  return blocks;
}

/** Nearest label matching `re` above the header row, inside the block's columns (or just left of the exercise column). */
function labelAbove(grid: CellGrid, block: Block, re: RegExp, maxRows = 6): string | null {
  for (let r = block.headerRow - 1; r >= Math.max(0, block.headerRow - maxRows); r--) {
    const row = grid[r] ?? [];
    for (let c = Math.max(0, block.from - 1); c < block.to; c++) {
      const m = re.exec(row[c] ?? "");
      if (m?.[1]) return m[1];
    }
  }
  return null;
}

const cellAt = (grid: CellGrid, r: number, c: number | undefined): string => (c === undefined ? "" : (grid[r]?.[c] ?? "").trim());

/**
 * Finds week blocks (`Tydzień N`, `Trening A/B`, a header row with `ćwiczenie`, `powt.`, `serie`, `RIR`, `tempo`, …) and
 * reads the exercise rows under each header until the first empty row. A missing load column is fine.
 */
export function parseCoachSheet(grid: CellGrid, comments: CellComments = new Map()): ImportDraft {
  const issues: ImportIssue[] = [];
  const sessions: ImportedSession[] = [];
  const blocks = findBlocks(grid).filter((b) => b.columns.has("repsText") || b.columns.has("sets"));
  if (blocks.length === 0) return { sessions, weeks: 0, exerciseCount: 0, issues: [{ where: "sheet", kind: "no_blocks" }] };

  const lettersUsed = new Map<number, number>();
  let lastWeek = 0;
  for (const block of blocks) {
    const where = cellAddress(block.headerRow, block.from);
    const weekLabel = labelAbove(grid, block, WEEK, grid.length);
    let week = weekLabel ? Number(weekLabel) : lastWeek + 1;
    if (!weekLabel) issues.push({ where, kind: "no_week" });
    // blocks in one row without their own week label continue the previous week's number only by order
    if (week < 1) week = 1;
    lastWeek = week;
    const used = lettersUsed.get(week) ?? 0;
    let label = labelAbove(grid, block, SESSION);
    if (!label) {
      label = String.fromCharCode(65 + Math.min(used, 25));
      issues.push({ where, kind: "no_session" });
    }
    lettersUsed.set(week, used + 1);

    const exercises: ImportedExercise[] = [];
    for (let r = block.headerRow + 1; r < grid.length; r++) {
      const cells = (c: Column) => cellAt(grid, r, block.columns.get(c));
      const blank = [...block.columns.values()].every((c) => cellAt(grid, r, c) === "");
      if (blank) break;
      const name = cells("exercise");
      if (name === "") continue; // a stray value without an exercise name is skipped
      if (matchHeader(name) === "exercise") break; // the next header row under the same block
      const labelOnly = [...block.columns.entries()].every(([col, c]) => col === "exercise" || cellAt(grid, r, c) === "");
      if (labelOnly && (SESSION.test(name) || WEEK.test(name))) break; // a stacked layout: the next session's label row
      const sets = cells("sets");
      const comment = cells("coachComment");
      const video = /https?:\/\/\S+/i.exec(comment)?.[0] ?? "";
      const row = {
        exercise: name,
        repsText: cells("repsText"),
        sets: setsToNumber(sets),
        rir: cells("rir"),
        tempo: cells("tempo"),
        restText: cells("restText"),
        loadText: cells("loadText"),
        coachComment: comment,
        videoUrl: safeVideoUrl(video) ? video : "",
        athleteNote: "",
        invalid: [] as GridField[],
      };
      const noteSources = [block.columns.get("loadText"), block.columns.get("exercise")];
      row.athleteNote = noteSources
        .map((c) => (c === undefined ? "" : (comments.get(cellAddress(r, c)) ?? "").trim()))
        .filter((s) => s !== "")
        .join("\n");
      row.invalid = invalidFields({ repsText: row.repsText, sets: sets, rir: row.rir, tempo: row.tempo, restText: row.restText, loadText: row.loadText });
      if (sets !== "" && row.sets === null && !row.invalid.includes("sets")) row.invalid.push("sets");
      if (row.invalid.length > 0) issues.push({ where: cellAddress(r, block.from), kind: "bad_notation" });
      if (video !== "" && row.videoUrl === "") issues.push({ where: cellAddress(r, block.from), kind: "bad_video" });
      exercises.push(row);
    }
    if (exercises.length > 0) sessions.push({ week, label, exercises });
  }
  sessions.sort((a, b) => a.week - b.week || a.label.localeCompare(b.label));
  const weeks = sessions.reduce((max, s) => Math.max(max, s.week), 0);
  const exerciseCount = sessions.reduce((sum, s) => sum + s.exercises.length, 0);
  return { sessions, weeks, exerciseCount, issues };
}
