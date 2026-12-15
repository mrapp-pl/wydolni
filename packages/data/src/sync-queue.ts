// Offline write queue for signed-in users (issue #2154): wraps the account backend so a write that fails for lack of
// signal is kept on this device and replayed later, instead of being lost. The rules (coalescing, temp ids, error
// classes) are pure functions in @wydolni/core/sync-queue; this file only stores the ops and talks to the account.
//
// - The queue lives in device storage under one key per account (`wydolni:sync-queue:v1:<user id>`); it never goes
//   anywhere but that account. "Delete my data" removes it with every other `wydolni:` key.
// - While anything is queued, new writes queue behind it, so the server sees changes in the order they were made.
// - Reads come from the account with the pending ops applied; a read that fails offline still fails (no read cache).

import {
  afterSend,
  applyPending,
  classifyWriteError,
  enqueue,
  isTempId,
  tempId,
  type PendingOp,
  type SyncRow,
} from "@wydolni/core/sync-queue";
import { defaultId, type BaseRow, type Collection } from "./collection";
import type { CollectionBackend, RemoteSource } from "./remote";
import type { KeyValueStore } from "./store";

export const SYNC_QUEUE_PREFIX = "wydolni:sync-queue:v1:";

export interface SyncQueueOptions {
  newId?: () => string;
  now?: () => Date;
  /** Called with ops the server refused for good (shown to the user once). */
  onDropped?: (ops: PendingOp[]) => void;
  /** Called whenever the number of queued ops changes (for a "waiting to sync" badge). */
  onPendingChange?: (count: number) => void;
  /** False when another account (or nobody) is signed in now: replay stops so ops are never sent with someone else's session. */
  isCurrent?: () => Promise<boolean>;
}

export interface FlushResult {
  sent: number;
  dropped: PendingOp[];
  /** ops still waiting (connection still down) */
  remaining: number;
}

/** A backend whose writes survive a lost connection. */
export interface QueuedBackend extends CollectionBackend {
  /** Sends what is queued, in order. Safe to call often (app focus, pull-to-refresh). */
  flush(): Promise<FlushResult>;
  pendingCount(): Promise<number>;
  /** The account backend without the queue (the device-to-account migration must see every failure). */
  readonly inner: CollectionBackend;
}

const MAX_ID_MAP = 500;

/** The view flag never goes to the server (a screen may pass a listed row back as a patch). */
function clean<V extends object>(value: V): V {
  if (!("pendingSync" in value)) return value;
  const { pendingSync: _flag, ...rest } = value as V & { pendingSync?: unknown };
  return rest as V;
}

const isMissingRow = (error: unknown) => error instanceof Error && /^Nie ma rekordu /.test(error.message);

function parseOps(raw: string | null): PendingOp[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? (value.filter((o) => typeof o === "object" && o !== null && "kind" in o && "id" in o) as PendingOp[]) : [];
  } catch {
    return [];
  }
}

export function queuedBackend(backend: CollectionBackend, device: KeyValueStore, options: SyncQueueOptions = {}): QueuedBackend {
  const key = `${SYNC_QUEUE_PREFIX}${backend.userId}`;
  const idKey = `${key}:ids`;
  const newId = options.newId ?? defaultId;
  const now = options.now ?? (() => new Date());
  /** last rows seen per collection, to return a whole row from an update made offline */
  const seen = new Map<string, Map<string, SyncRow>>();
  let chain: Promise<unknown> = Promise.resolve();

  /** One queue operation at a time (screens may write in parallel). */
  function serial<R>(task: () => Promise<R>): Promise<R> {
    const run = chain.then(task, task);
    chain = run.catch(() => undefined);
    return run;
  }

  const load = async () => parseOps(await device.getItem(key));
  async function save(ops: PendingOp[]) {
    if (ops.length === 0) await device.removeItem(key);
    else await device.setItem(key, JSON.stringify(ops));
    options.onPendingChange?.(ops.length);
  }

  /** temp id → server id of entries already sent (a screen may still show the temp id). */
  async function idMap(): Promise<Record<string, string>> {
    try {
      const raw = await device.getItem(idKey);
      const value: unknown = raw ? JSON.parse(raw) : {};
      return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, string>) : {};
    } catch {
      return {};
    }
  }
  async function rememberId(from: string, to: string) {
    const map = await idMap();
    map[from] = to;
    const entries = Object.entries(map).slice(-MAX_ID_MAP);
    await device.setItem(idKey, JSON.stringify(Object.fromEntries(entries)));
  }
  async function resolve(id: string): Promise<string> {
    return isTempId(id) ? ((await idMap())[id] ?? id) : id;
  }
  /** Top-level payload values that are temp ids of already-sent entries → their server ids. */
  async function resolvePayload<V extends object>(value: V): Promise<V> {
    const temps = Object.values(value).filter((v): v is string => typeof v === "string" && isTempId(v));
    if (temps.length === 0) return value;
    const map = await idMap();
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = typeof v === "string" && isTempId(v) ? (map[v] ?? v) : v;
    return out as V;
  }
  const holdsTempId = (value: object) => Object.values(value).some((v) => typeof v === "string" && isTempId(v));

  function remember(collection: string, rows: readonly SyncRow[]) {
    const map = seen.get(collection) ?? new Map<string, SyncRow>();
    for (const r of rows) map.set(r.id, r);
    seen.set(collection, map);
  }

  async function flushNow(): Promise<FlushResult> {
    let ops = await load();
    const dropped: PendingOp[] = [];
    let sent = 0;
    while (ops.length > 0) {
      if (options.isCurrent && !(await options.isCurrent())) break;
      const head = ops[0]!;
      const target = backend.collection<BaseRow>(head.collection);
      if (!target) {
        // the collection has no table any more: nothing can be sent
        dropped.push(head);
        ops = ops.slice(1);
        await save(ops);
        continue;
      }
      let step;
      try {
        if (head.kind === "insert") {
          const { created_at: _shown, ...row } = head.row;
          const saved = await target.insert(row as never);
          await rememberId(head.id, saved.id);
          step = afterSend(ops, { kind: "sent", serverId: saved.id });
        } else if (head.kind === "update") {
          if (isTempId(head.id)) step = afterSend(ops, { kind: "missing" });
          else {
            await target.update(head.id, head.patch as never);
            step = afterSend(ops, { kind: "sent" });
          }
        } else {
          if (!isTempId(head.id)) await target.remove(head.id);
          step = afterSend(ops, { kind: "sent" });
        }
      } catch (error) {
        step = afterSend(ops, isMissingRow(error) ? { kind: "missing" } : { kind: "failed", error });
      }
      if (step.dropped) dropped.push(step.dropped);
      else if (!step.stop) sent++;
      ops = step.ops;
      await save(ops);
      if (step.stop) break;
    }
    if (dropped.length > 0) options.onDropped?.(dropped);
    return { sent, dropped, remaining: ops.length };
  }

  function wrap<T extends BaseRow>(name: string, remote: Collection<T>): Collection<T> {
    const view = async (rows: T[]) => {
      remember(name, rows as unknown as SyncRow[]);
      return applyPending(rows as unknown as SyncRow[], await load(), name).rows as unknown as T[];
    };

    /**
     * Tries the account first (after sending what is queued); queues the op when there is no connection or when it
     * still refers to an entry waiting in the queue. `prepare` runs after the flush, so temp ids of entries just sent
     * are translated to their server ids.
     */
    async function write<P, R>(prepare: () => Promise<P>, direct: (p: P) => Promise<R>, queued: (p: P) => Promise<R>, mustQueue: (p: P) => boolean): Promise<R> {
      return serial(async () => {
        if ((await load()).length > 0) await flushNow();
        const p = await prepare();
        if ((await load()).length > 0 || mustQueue(p)) return queued(p);
        try {
          return await direct(p);
        } catch (error) {
          if (classifyWriteError(error) !== "transient") throw error;
          return queued(p);
        }
      });
    }

    async function push(op: PendingOp) {
      await save(enqueue(await load(), op));
    }

    return {
      async list(where) {
        const rows = await view(await remote.list());
        return where ? rows.filter(where) : rows;
      },
      async get(shownId) {
        const id = await resolve(shownId);
        if (isTempId(id)) return (applyPending<SyncRow>([], await load(), name).rows.find((r) => r.id === id) as unknown as T | undefined) ?? null;
        const row = await remote.get(id);
        const rows = await view(row ? [row] : []);
        return rows.find((r) => r.id === id) ?? null;
      },
      insert(input) {
        const base = clean(input);
        return write(
          () => resolvePayload(base),
          (row) => remote.insert(row),
          async (row) => {
            const id = tempId(newId());
            const created_at = now().toISOString();
            // created_at is kept for the screens (lists sort by it); it is stripped again when the row is sent
            const full = { ...(row as object), created_at } as Record<string, unknown>;
            await push({ kind: "insert", collection: name, id, row: full, at: created_at });
            return { ...full, id, pendingSync: true } as unknown as T;
          },
          (row) => holdsTempId(row), // a reference to an entry still in the queue cannot go to the account before it
        );
      },
      update(shownId, input) {
        const base = clean(input);
        return write(
          async () => ({ id: await resolve(shownId), patch: await resolvePayload(base) }),
          ({ id, patch }) => remote.update(id, patch),
          async ({ id, patch }) => {
            await push({ kind: "update", collection: name, id, patch: patch as Record<string, unknown>, at: now().toISOString() });
            const ops = await load();
            const known = seen.get(name)?.get(id) ?? seen.get(name)?.get(shownId) ?? ({ id } as SyncRow);
            const row = applyPending([{ ...known, id }], ops, name).rows[0] ?? { ...known, ...(patch as object), id };
            return row as unknown as T;
          },
          ({ id, patch }) => isTempId(id) || holdsTempId(patch),
        );
      },
      remove(shownId) {
        return write(
          () => resolve(shownId),
          (id) => remote.remove(id),
          (id) => push({ kind: "remove", collection: name, id, at: now().toISOString() }),
          (id) => isTempId(id),
        );
      },
      async exportAll() {
        return view(await remote.exportAll());
      },
      async clear() {
        await serial(async () => save((await load()).filter((o) => o.collection !== name)));
        await remote.clear();
      },
    };
  }

  return {
    get userId() {
      return backend.userId;
    },
    handles: (name) => backend.handles(name),
    collection<T extends BaseRow>(name: string) {
      const remote = backend.collection<T>(name);
      return remote ? wrap(name, remote) : null;
    },
    ...(backend.consents ? { consents: backend.consents } : {}),
    flush: () => serial(flushNow),
    pendingCount: async () => (await load()).length,
    inner: backend,
  };
}

/** The account source with a write queue on this device (one queue per signed-in account). */
export function queuedRemote(remote: RemoteSource, device: KeyValueStore, options: SyncQueueOptions = {}): RemoteSource & { active(): Promise<QueuedBackend | null> } {
  let cached: { from: CollectionBackend; to: QueuedBackend } | null = null;
  const active = async () => {
    const backend = await remote.current();
    if (!backend) return null;
    if (cached?.from !== backend) {
      const userId = backend.userId;
      cached = {
        from: backend,
        to: queuedBackend(backend, device, { ...options, isCurrent: async () => (await remote.current())?.userId === userId }),
      };
    }
    return cached.to;
  };
  return { current: active, active };
}
