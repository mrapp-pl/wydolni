// Offline write queue for signed-in users (issue #2154): the pure model. No I/O — the data layer stores the ops on
// the device and replays them against the account. Rows are plain JSON objects with an `id`.
//
// Rules
// - An entry made offline gets a temporary id (`pending:<uuid>`); the server assigns the real id on insert, so after
//   the insert every later op and any payload field holding the temporary id is rewritten (`rewriteIds`).
// - Ops on the same row coalesce (`enqueue`): insert+update → insert, insert+remove → nothing,
//   update+update → merged patch, update+remove → remove, remove+anything → remove stays.
// - Last write wins per field; a row deleted on the server makes a pending update on it a no-op (reported).

export type SyncRow = { id: string } & Record<string, unknown>;

export type PendingOp =
  | { kind: "insert"; collection: string; id: string; row: Record<string, unknown>; at: string }
  | { kind: "update"; collection: string; id: string; patch: Record<string, unknown>; at: string }
  | { kind: "remove"; collection: string; id: string; at: string };

export const TEMP_ID_PREFIX = "pending:";

export const isTempId = (id: string): boolean => id.startsWith(TEMP_ID_PREFIX);

/** True for a row shown from the offline queue (not yet on the account). */
export const isPendingSync = (row: unknown): boolean =>
  typeof row === "object" && row !== null && (row as { pendingSync?: unknown }).pendingSync === true;

/** Temporary id for a row created offline (`uuid` from the caller, so this stays pure). */
export const tempId = (uuid: string): string => `${TEMP_ID_PREFIX}${uuid}`;

const sameRow = (a: PendingOp, b: { collection: string; id: string }) => a.collection === b.collection && a.id === b.id;

/**
 * Adds an op to the queue, merging it with a pending op on the same row. Returns a new array; order of first
 * appearance is kept, so replay stays in the order the user made the changes.
 */
export function enqueue(ops: readonly PendingOp[], op: PendingOp): PendingOp[] {
  const i = ops.findIndex((o) => sameRow(o, op));
  if (i === -1) return [...ops, op];
  const prev = ops[i]!;
  const out = ops.slice();
  if (prev.kind === "insert") {
    if (op.kind === "update") out[i] = { ...prev, row: { ...prev.row, ...op.patch } };
    else if (op.kind === "remove") out.splice(i, 1); // never reached the server: nothing to send
    else out[i] = op; // a second insert with the same temp id replaces the first
    return out;
  }
  if (prev.kind === "update") {
    if (op.kind === "update") out[i] = { ...prev, patch: { ...prev.patch, ...op.patch } };
    else out[i] = op; // remove (or a re-insert) supersedes the patch
    return out;
  }
  // prev is a remove: a later update on a removed row is dropped; an insert with the same id is a new row
  if (op.kind === "insert") out[i] = op;
  return out;
}

export interface PendingView<T extends SyncRow> {
  rows: Array<T & { pendingSync?: true }>;
  /** ids (in this collection) with a change not yet on the server */
  pendingIds: string[];
}

/**
 * What the screen shows: rows from the account with the pending ops of `collection` applied. Pending inserts are
 * appended (in queue order), patched rows keep their position, removed rows are hidden. Changed rows are flagged.
 */
export function applyPending<T extends SyncRow>(rows: readonly T[], ops: readonly PendingOp[], collection: string): PendingView<T> {
  const mine = ops.filter((o) => o.collection === collection);
  const byId = new Map(mine.map((o) => [o.id, o]));
  const out: Array<T & { pendingSync?: true }> = [];
  for (const row of rows) {
    const op = byId.get(row.id);
    if (!op) out.push(row);
    else if (op.kind === "update") out.push({ ...row, ...op.patch, id: row.id, pendingSync: true });
    else if (op.kind === "insert") out.push({ ...row, ...op.row, id: row.id, pendingSync: true });
    // remove → hidden
  }
  const present = new Set(rows.map((r) => r.id));
  for (const op of mine) {
    if (op.kind === "insert" && !present.has(op.id)) out.push({ ...(op.row as T), id: op.id, pendingSync: true });
  }
  return { rows: out, pendingIds: mine.map((o) => o.id) };
}

/** Replaces a temporary id with the server id in later ops: their own id and any payload value equal to it. */
export function rewriteIds(ops: readonly PendingOp[], fromId: string, toId: string): PendingOp[] {
  const swap = (value: Record<string, unknown>): Record<string, unknown> => {
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === fromId) {
        next[k] = toId;
        changed = true;
      } else next[k] = v;
    }
    return changed ? next : value;
  };
  return ops.map((op) => {
    const id = op.id === fromId ? toId : op.id;
    if (op.kind === "insert") return { ...op, id, row: swap(op.row) };
    if (op.kind === "update") return { ...op, id, patch: swap(op.patch) };
    return { ...op, id };
  });
}

export type WriteErrorClass = "transient" | "permanent" | "already_saved";

/**
 * Why a write failed, from the error the data layer saw. `transient` = worth keeping and retrying (no network,
 * timeout, server overloaded); `already_saved` = a replayed insert hit a unique constraint (the first try reached
 * the server); `permanent` = the server refused it (RLS, validation, missing row) — retrying would never help.
 */
export function classifyWriteError(error: unknown): WriteErrorClass {
  const e = error as { name?: unknown; code?: unknown; message?: unknown; status?: unknown } | null;
  const code = typeof e?.code === "string" ? e.code : "";
  const message = typeof e?.message === "string" ? e.message : String(error ?? "");
  const status = typeof e?.status === "number" ? e.status : null;
  if (code === "23505") return "already_saved";
  if (/failed to fetch|network ?request failed|networkerror|load failed|fetch failed|timed? ?out|timeout|econn|enotfound|offline|aborted/i.test(message)) return "transient";
  if (status !== null && (status >= 500 || status === 401 || status === 408 || status === 429)) return "transient";
  // an expired session is not a refusal of the entry: keep it until the user is signed in again
  if (code === "PGRST301" || /jwt expired|invalid jwt|not authenticated/i.test(message)) return "transient";
  if (e?.name === "TypeError" && /fetch/i.test(message)) return "transient";
  if (code === "" && status === null && /^[^:]*:\s*$/.test(message)) return "transient"; // empty message from a dropped connection
  return "permanent";
}

/** Outcome of sending the head op, applied to the queue. */
export type ReplayOutcome =
  | { kind: "sent"; serverId?: string }
  | { kind: "failed"; error: unknown }
  | { kind: "missing" }; // update/remove of a row the server no longer has

export interface ReplayResult {
  ops: PendingOp[];
  /** stop replaying (connection still down) */
  stop: boolean;
  /** op dropped for good, to report to the user */
  dropped: PendingOp | null;
}

/**
 * Applies the outcome of sending `ops[0]`. Sent → removed, and a temp id is rewritten to the server id in the rest.
 * Transient failure → kept, replay stops. Already saved → removed (its server id is unknown, so a later op on the
 * same temp id ends as "missing" and is reported). Permanent failure or missing row → dropped and reported.
 */
export function afterSend(ops: readonly PendingOp[], outcome: ReplayOutcome): ReplayResult {
  const [head, ...rest] = ops;
  if (!head) return { ops: [], stop: true, dropped: null };
  if (outcome.kind === "sent") {
    const next = head.kind === "insert" && outcome.serverId && outcome.serverId !== head.id ? rewriteIds(rest, head.id, outcome.serverId) : rest;
    return { ops: next, stop: false, dropped: null };
  }
  if (outcome.kind === "missing") return { ops: rest, stop: false, dropped: head.kind === "remove" ? null : head };
  const cls = classifyWriteError(outcome.error);
  if (cls === "transient") return { ops: [...ops], stop: true, dropped: null };
  if (cls === "already_saved") return { ops: rest, stop: false, dropped: null };
  return { ops: rest, stop: false, dropped: head };
}
