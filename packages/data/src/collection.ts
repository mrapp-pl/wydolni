// Kolekcja rekordów w trybie lokalnym: jedna tablica JSON na kolekcję w KeyValueStore.
// Zachowuje zasady bazy (docs: ARCHITECTURE.md → „Baza danych”): id i created_at nadaje
// warstwa danych, nie wołający; listy sortowane po [created_at, id].
// Po zalogowaniu (`store.remote`, remote.ts) ta sama kolekcja czyta i zapisuje konto w Supabase.

import type { KeyValueStore } from "./store";

export interface BaseRow {
  id: string;
  created_at: string;
  updated_at?: string | null;
}

/** Pola, które nadaje warstwa danych — wołający ich nie podaje. */
type ServerFields = "id" | "created_at" | "updated_at";
export type NewRow<T extends BaseRow> = Omit<T, ServerFields>;
export type RowPatch<T extends BaseRow> = Partial<Omit<T, ServerFields>>;

/**
 * Write only if the row is still the version the caller has seen (its `updated_at`). Someone else can change the same
 * row meanwhile — a coach and the athlete share `plan_days` — and a stale write would silently undo their change.
 */
export interface WriteGuard {
  updated_at: string | null;
}

/** The guarded write was refused: the row changed or was removed since it was read. Nothing was saved. */
export class RowChangedError extends Error {
  constructor(collection: string) {
    super(`${collection}: row changed since it was read`);
    this.name = "RowChangedError";
  }
}

/** Text columns a collection can be narrowed by in the database (ids, days). */
export type FilterField<T> = Extract<{ [K in keyof T]-?: NonNullable<T[K]> extends string ? K : never }[keyof T], string>;

export interface Collection<T extends BaseRow> {
  list(where?: (row: T) => boolean): Promise<T[]>;
  /**
   * Rows whose `field` is one of `values`, sorted like `list`. On an account the filter runs in the database, so a big table
   * (`activity_streams`: tens of kilobytes per row) is never downloaded to find one row. `list(where)` reads it all.
   */
  listIn(field: FilterField<T>, values: readonly string[]): Promise<T[]>;
  /**
   * Rows whose day in `field` (`YYYY-MM-DD`) lies in [from, to], both ends included, sorted like `list`. On an account only
   * these rows are fetched, so a screen that shows a week or a month never downloads the whole history.
   * "0000-01-01" and "9999-12-31" mean "no limit": they are never sent to the database, which has no year 0.
   */
  listBetween(field: FilterField<T>, from: string, to: string, where?: (row: T) => boolean): Promise<T[]>;
  /** One text column of every row (e.g. which workouts have samples), without downloading the rows. No promised order. */
  column(field: FilterField<T>): Promise<string[]>;
  get(id: string): Promise<T | null>;
  insert(row: NewRow<T>): Promise<T>;
  /**
   * Many rows of the same shape in as few writes as possible (a history import). Returns nothing on purpose: a bulk
   * insert does not promise the order of the returned rows, so rows that need their new ids (a workout and its stream)
   * go through `insert`. Written in parts: after a failure the earlier parts stay.
   */
  insertMany(rows: readonly NewRow<T>[]): Promise<void>;
  /** With `seen`: rejects with `RowChangedError` when the row is not that version any more. */
  update(id: string, patch: RowPatch<T>, seen?: WriteGuard): Promise<T>;
  /** With `seen`: as in `update`. */
  remove(id: string, seen?: WriteGuard): Promise<void>;
  /** Removes every row whose `field` is one of `values`, without reading them first. */
  removeIn(field: FilterField<T>, values: readonly string[]): Promise<void>;
  /**
   * Many rows at once, each only if it is still the version in `seen`. Returns the ids of the rows that were left alone,
   * because somebody changed or removed them in the meantime.
   */
  removeSeen(seen: readonly T[]): Promise<string[]>;
  /** Wszystkie rekordy kolekcji (eksport danych użytkownika). */
  exportAll(): Promise<T[]>;
  /** Usuwa całą kolekcję (usunięcie konta w trybie lokalnym). */
  clear(): Promise<void>;
}

export interface CollectionOptions {
  /** Prefiks kluczy; wersja w nazwie pozwala na migrację formatu. */
  prefix?: string;
  now?: () => Date;
  newId?: () => string;
}

const DEFAULT_PREFIX = "wydolni:v1:";

export function defaultId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  // Hermes bez crypto.randomUUID — format UUID v4 z Math.random (tryb lokalny, nie bezpieczeństwo).
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** A column value as a list: empty when the row has none. */
export const textOf = (value: unknown): string[] => (typeof value === "string" ? [value] : []);

function byCreated<T extends BaseRow>(a: T, b: T): number {
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Is the day in `field` within [from, to]? Shared by the device and the account collection; a row without a day is not. */
export function inDays<T extends BaseRow>(row: T, field: FilterField<T>, from: string, to: string): boolean {
  const day = row[field] as string | null;
  return day !== null && day >= from && day <= to;
}

/**
 * Kolekcja repozytorium. Bez konta — w urządzeniu; z aktywnym kontem (`store.remote` zwraca backend z tabelą
 * dla tej nazwy) — na koncie. Wybór zapada przy każdej operacji, więc zalogowanie i wylogowanie działa od razu.
 */
export function localCollection<T extends BaseRow>(
  store: KeyValueStore,
  name: string,
  options: CollectionOptions = {},
): Collection<T> {
  const device = deviceCollection<T>(store, name, options);
  const remote = store.remote;
  if (!remote) return device;
  const target = async (): Promise<Collection<T>> => (await remote.current())?.collection<T>(name) ?? device;
  return {
    list: async (where) => (await target()).list(where),
    listIn: async (field, values) => (await target()).listIn(field, values),
    listBetween: async (field, from, to, where) => (await target()).listBetween(field, from, to, where),
    column: async (field) => (await target()).column(field),
    get: async (id) => (await target()).get(id),
    insert: async (row) => (await target()).insert(row),
    insertMany: async (rows) => (await target()).insertMany(rows),
    update: async (id, patch, seen) => (await target()).update(id, patch, seen),
    remove: async (id, seen) => (await target()).remove(id, seen),
    removeIn: async (field, values) => (await target()).removeIn(field, values),
    removeSeen: async (seen) => (await target()).removeSeen(seen),
    exportAll: async () => (await target()).exportAll(),
    clear: async () => (await target()).clear(),
  };
}

/** Kolekcja zawsze w urządzeniu (eksport, usunięcie i przeniesienie danych z urządzenia na konto). */
export function deviceCollection<T extends BaseRow>(
  store: KeyValueStore,
  name: string,
  options: CollectionOptions = {},
): Collection<T> {
  const key = `${options.prefix ?? DEFAULT_PREFIX}${name}`;
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? defaultId;
  // Zapisy po kolei, żeby dwa równoległe insert() nie nadpisały sobie tablicy.
  let queue: Promise<unknown> = Promise.resolve();

  async function read(): Promise<T[]> {
    const raw = await store.getItem(key);
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }

  const assertSeen = (row: T | undefined, seen: WriteGuard | undefined) => {
    if (seen && (!row || (row.updated_at ?? null) !== (seen.updated_at ?? null))) throw new RowChangedError(name);
  };

  function mutate<R>(fn: (rows: T[]) => { rows: T[]; result: R }): Promise<R> {
    const next = queue.then(async () => {
      const { rows, result } = fn(await read());
      await store.setItem(key, JSON.stringify(rows));
      return result;
    });
    queue = next.catch(() => undefined);
    return next;
  }

  const has = (field: FilterField<T>, values: readonly string[]) => {
    const wanted = new Set<unknown>(values);
    return (row: T) => wanted.has(row[field]);
  };
  const create = (row: NewRow<T>): T => ({ ...row, id: newId(), created_at: now().toISOString(), updated_at: null }) as unknown as T;

  return {
    async list(where) {
      const rows = await read();
      return (where ? rows.filter(where) : rows).sort(byCreated);
    },
    async listIn(field, values) {
      return (await read()).filter(has(field, values)).sort(byCreated);
    },
    async listBetween(field, from, to, where) {
      return (await read()).filter((r) => inDays(r, field, from, to) && (where?.(r) ?? true)).sort(byCreated);
    },
    async column(field) {
      return (await read()).flatMap((row) => textOf(row[field]));
    },
    async get(id) {
      return (await read()).find((r) => r.id === id) ?? null;
    },
    insert(row) {
      return mutate((rows) => {
        const created = create(row);
        return { rows: [...rows, created], result: created };
      });
    },
    async insertMany(added) {
      if (added.length === 0) return;
      await mutate((rows) => ({ rows: [...rows, ...added.map(create)], result: undefined }));
    },
    update(id, patch, seen) {
      return mutate((rows) => {
        const index = rows.findIndex((r) => r.id === id);
        assertSeen(rows[index], seen);
        if (index < 0) throw new Error(`Nie ma rekordu ${id} w kolekcji ${name}`);
        const updated = { ...rows[index], ...patch, id, updated_at: now().toISOString() } as T;
        const copy = rows.slice();
        copy[index] = updated;
        return { rows: copy, result: updated };
      });
    },
    remove(id, seen) {
      return mutate((rows) => {
        assertSeen(rows.find((r) => r.id === id), seen);
        return { rows: rows.filter((r) => r.id !== id), result: undefined };
      });
    },
    async removeIn(field, values) {
      if (values.length === 0) return;
      const gone = has(field, values);
      await mutate((rows) => ({ rows: rows.filter((r) => !gone(r)), result: undefined }));
    },
    removeSeen(seen) {
      return mutate((rows) => {
        const versions = new Map(seen.map((r) => [r.id, r.updated_at ?? null]));
        const gone = new Set(rows.filter((r) => versions.has(r.id) && versions.get(r.id) === (r.updated_at ?? null)).map((r) => r.id));
        return { rows: rows.filter((r) => !gone.has(r.id)), result: seen.map((r) => r.id).filter((id) => !gone.has(id)) };
      });
    },
    async exportAll() {
      return (await read()).sort(byCreated);
    },
    async clear() {
      await queue;
      await store.removeItem(key);
    },
  };
}
