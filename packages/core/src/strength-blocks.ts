// Strength: reusable exercise blocks ("Skipy zestaw 3", "Rozciąganie zestaw 2") — issue #2271.
// A block is a named, ordered list of prescription rows that the coach saves once and inserts into any session.
// Pure functions; raw notation text (`8+8`, `rir2`, `2011`, `(30s)150s`) is copied untouched, never "corrected".
// Blocks live locally next to the own library (no migration). Positions are 1-based like the data layer.
import type { StrengthPrescription } from "./strength";

/** The part of a prescription that a block stores (no ids, no session, no position). */
export type BlockRow = Pick<
  StrengthPrescription,
  "exercise" | "catalogKey" | "repsText" | "sets" | "rir" | "tempo" | "restText" | "loadText" | "coachComment" | "videoUrl" | "optional"
>;

export interface StrengthBlock {
  id: string;
  name: string;
  rows: BlockRow[];
}

const TEXT_FIELDS = ["exercise", "repsText", "rir", "tempo", "restText", "loadText", "coachComment", "videoUrl"] as const;

function toBlockRow(rx: BlockRow): BlockRow {
  return {
    exercise: rx.exercise, catalogKey: rx.catalogKey, repsText: rx.repsText, sets: rx.sets, rir: rx.rir, tempo: rx.tempo,
    restText: rx.restText, loadText: rx.loadText, coachComment: rx.coachComment, videoUrl: rx.videoUrl, optional: rx.optional,
  };
}

/** Same name ignoring case and surrounding/repeated spaces. */
function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("pl");
}

/** `name`, or `name (2)`, `name (3)`… when a block of that name already exists. Blank names give an empty string. */
export function uniqueBlockName(name: string, existing: readonly Pick<StrengthBlock, "name">[]): string {
  const base = name.trim().replace(/\s+/g, " ");
  if (base === "") return "";
  const taken = new Set(existing.map((b) => nameKey(b.name)));
  if (!taken.has(nameKey(base))) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})`;
    if (!taken.has(nameKey(candidate))) return candidate;
  }
}

export type BlockBuild = { ok: true; block: StrengthBlock } | { ok: false; error: "empty_name" | "no_rows" };

/**
 * Builds a block from the rows selected in the editor. Rows are taken in session order (by `position`, ties keep the
 * given order); rows without an exercise name are skipped. A duplicate name gets a number (see `uniqueBlockName`).
 */
export function buildBlock(
  name: string,
  selected: readonly StrengthPrescription[],
  existing: readonly Pick<StrengthBlock, "name">[],
  newId: () => string,
): BlockBuild {
  const unique = uniqueBlockName(name, existing);
  if (unique === "") return { ok: false, error: "empty_name" };
  const rows = selected
    .map((rx, order) => ({ rx, order }))
    .filter(({ rx }) => rx.exercise.trim() !== "")
    .sort((a, b) => a.rx.position - b.rx.position || a.order - b.order)
    .map(({ rx }) => toBlockRow(rx));
  if (rows.length === 0) return { ok: false, error: "no_rows" };
  return { ok: true, block: { id: newId(), name: unique, rows } };
}

export type BlockParse = { ok: true; block: StrengthBlock } | { ok: false; errors: string[] };

/** Checks data read from storage or a file (unknown shape). Returns a clean copy or the list of problems. */
export function parseBlock(input: unknown): BlockParse {
  const errors: string[] = [];
  if (typeof input !== "object" || input === null) return { ok: false, errors: ["block: not an object"] };
  const o = input as Record<string, unknown>;
  if (typeof o.id !== "string" || o.id === "") errors.push("id: required text");
  if (typeof o.name !== "string" || o.name.trim() === "") errors.push("name: required text");
  if (!Array.isArray(o.rows) || o.rows.length === 0) errors.push("rows: at least one row");
  const rows: BlockRow[] = [];
  if (Array.isArray(o.rows)) {
    o.rows.forEach((raw: unknown, i) => {
      if (typeof raw !== "object" || raw === null) return void errors.push(`rows[${i}]: not an object`);
      const r = raw as Record<string, unknown>;
      for (const f of TEXT_FIELDS) if (typeof r[f] !== "string") errors.push(`rows[${i}].${f}: text expected`);
      if (typeof r.exercise === "string" && r.exercise.trim() === "") errors.push(`rows[${i}].exercise: required`);
      if (r.catalogKey !== null && typeof r.catalogKey !== "string") errors.push(`rows[${i}].catalogKey: text or null`);
      if (r.sets !== null && !(typeof r.sets === "number" && Number.isInteger(r.sets) && r.sets >= 0)) errors.push(`rows[${i}].sets: whole number or null`);
      if (typeof r.optional !== "boolean") errors.push(`rows[${i}].optional: true or false`);
      if (errors.length === 0) rows.push(toBlockRow(r as unknown as BlockRow));
    });
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, block: { id: o.id as string, name: (o.name as string).trim(), rows } };
}

export interface BlockInsertion {
  /** New prescriptions, ready to store: fresh ids, the target session, consecutive positions. */
  inserted: StrengthPrescription[];
  /** Existing rows whose position changes because the block went in before them. */
  moved: { id: string; position: number }[];
}

/**
 * Rows to add when a block is inserted into a session. `index` is the 0-based place among the session's current rows
 * (0 = first, `rows.length` or more = at the end). Existing rows after it shift down by the block's length.
 */
export function insertBlock(
  block: Pick<StrengthBlock, "rows">,
  sessionId: string,
  current: readonly Pick<StrengthPrescription, "id" | "position">[],
  index: number,
  newId: () => string,
): BlockInsertion {
  const sorted = [...current].sort((a, b) => a.position - b.position);
  const at = Math.min(Math.max(Number.isFinite(index) ? Math.trunc(index) : sorted.length, 0), sorted.length);
  const inserted = block.rows.map((row, i): StrengthPrescription => ({
    ...toBlockRow(row), id: newId(), sessionId, position: at + i + 1,
  }));
  const moved = sorted.slice(at).map((rx, i) => ({ id: rx.id, position: at + block.rows.length + i + 1 }))
    .filter((m, i) => m.position !== sorted[at + i]!.position);
  return { inserted, moved };
}

/** Removes a block by id; the same array when it is not there. */
export function removeBlock<T extends Pick<StrengthBlock, "id">>(blocks: readonly T[], id: string): T[] {
  return blocks.some((b) => b.id === id) ? blocks.filter((b) => b.id !== id) : [...blocks];
}
