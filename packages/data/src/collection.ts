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

export interface Collection<T extends BaseRow> {
  list(where?: (row: T) => boolean): Promise<T[]>;
  get(id: string): Promise<T | null>;
  insert(row: NewRow<T>): Promise<T>;
  update(id: string, patch: RowPatch<T>): Promise<T>;
  remove(id: string): Promise<void>;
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

function byCreated<T extends BaseRow>(a: T, b: T): number {
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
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
    get: async (id) => (await target()).get(id),
    insert: async (row) => (await target()).insert(row),
    update: async (id, patch) => (await target()).update(id, patch),
    remove: async (id) => (await target()).remove(id),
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

  function mutate<R>(fn: (rows: T[]) => { rows: T[]; result: R }): Promise<R> {
    const next = queue.then(async () => {
      const { rows, result } = fn(await read());
      await store.setItem(key, JSON.stringify(rows));
      return result;
    });
    queue = next.catch(() => undefined);
    return next;
  }

  return {
    async list(where) {
      const rows = await read();
      return (where ? rows.filter(where) : rows).sort(byCreated);
    },
    async get(id) {
      return (await read()).find((r) => r.id === id) ?? null;
    },
    insert(row) {
      return mutate((rows) => {
        const created = { ...row, id: newId(), created_at: now().toISOString(), updated_at: null } as unknown as T;
        return { rows: [...rows, created], result: created };
      });
    },
    update(id, patch) {
      return mutate((rows) => {
        const index = rows.findIndex((r) => r.id === id);
        if (index < 0) throw new Error(`Nie ma rekordu ${id} w kolekcji ${name}`);
        const updated = { ...rows[index], ...patch, id, updated_at: now().toISOString() } as T;
        const copy = rows.slice();
        copy[index] = updated;
        return { rows: copy, result: updated };
      });
    },
    remove(id) {
      return mutate((rows) => ({ rows: rows.filter((r) => r.id !== id), result: undefined }));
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
