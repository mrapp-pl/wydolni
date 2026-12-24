// Adapter Supabase: ta sama Collection<T> co w trybie lokalnym, ale wiersze leżą w tabeli na koncie.
//
// Repozytoria piszą `LOCAL_USER_ID` jako „ja” (user_id, owner_id, created_by, id profilu). Adapter tłumaczy go
// w obie strony na auth.uid() z sesji, więc repozytoria i ekrany działają bez zmian. Id i created_at nadaje serwer
// (trigger `enforce_server_defaults`), RLS pilnuje, żeby każdy czytał i zmieniał tylko swoje.
// Zapytania zawężamy do własnych wierszy także jawnie: trener z dostępem widziałby inaczej wiersze biegacza.

import type { SupabaseClient } from "@supabase/supabase-js";
import { getUnit } from "@wydolni/core/catalog";
import type { Database } from "@wydolni/db";
import { RowChangedError, inDays, textOf, type BaseRow, type Collection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { catalogCodeFromId, catalogUnitId } from "./plan";
import type { AccountConsents, CollectionBackend, RemoteSource } from "./remote";
import { strengthRowForDb } from "./strength-db";

export type { Database };
export type WydolniClient = SupabaseClient<Database>;
// Tabela wybierana w czasie działania (nazwa kolekcji), więc zapytanie jest bez typów; kształt wiersza
// pilnuje repozytorium (Tables<...>) i testy adaptera.
type UntypedClient = SupabaseClient;
type Row = Record<string, unknown>;

/** Jak kolekcja trybu lokalnego leży w bazie. */
export interface TableSpec {
  /** Kolumna właściciela (filtr „tylko moje”). */
  owner: "user_id" | "owner_id" | "athlete_id" | "id";
  /** Wiersz lokalny → kolumny tabeli (po podmianie id użytkownika). */
  toDb?: (row: Row, userId: string) => Row;
  /** Wiersz z tabeli → kształt lokalny (przed podmianą id użytkownika). */
  fromDb?: (row: Row) => Row;
  /** Rows per page of a full read; smaller for tables with big rows (default 1000, the PostgREST limit). */
  pageSize?: number;
  /** Columns the database returns after an insert (default all). Set for big rows: the client already has the rest. */
  insertReturns?: string;
}

const STREAM_PATH_PREFIX = `${LOCAL_USER_ID}/`;

/**
 * Kolekcje z tabelą na koncie. Kolekcja spoza tej listy zostaje w urządzeniu także po zalogowaniu
 * (zapadka w supabase.test.ts: każda kolekcja z LOCAL_COLLECTIONS jest tu albo w DEVICE_ONLY_COLLECTIONS).
 */
export const TABLE_SPECS = {
  shoes: { owner: "user_id" },
  races: { owner: "user_id" },
  race_results: { owner: "user_id" },
  plan_days: { owner: "user_id" },
  athlete_zones: { owner: "user_id" },
  wellness_days: { owner: "user_id" },
  meals: { owner: "user_id" },
  recipes: { owner: "user_id" },
  // No column for the water target: the API refuses a row with it. The forms offer it only without an account.
  nutrition_settings: { owner: "user_id", toDb: ({ water_ml_per_kg: _water, ...row }) => row },
  nutrition_days: { owner: "user_id" },
  food_favorites: { owner: "user_id" },
  meal_templates: { owner: "user_id" },
  water_days: { owner: "user_id" },
  goals: { owner: "user_id" },
  habits: { owner: "user_id" },
  habit_logs: { owner: "user_id" },
  // Etap „tylko właściciel”: RLS pozwala zapisywać te tabele wyłącznie administratorowi.
  coach_athletes: { owner: "user_id" },
  ai_sessions: { owner: "user_id" },
  ai_messages: { owner: "user_id" },
  ai_settings: { owner: "user_id" },
  // Lokalnie tylko produkty własne (source = 'user'); współdzielone (owner_id null) czyta moduł żywienia osobno.
  foods: { owner: "owner_id" },
  // Trening siłowy (migracja 20261210080100): każda tabela ma `athlete_id` = właściciel; plan i zapisy czyszczone
  // do limitów kolumn (strength-db.ts), żeby jeden zbyt długi wpis z urządzenia nie zatrzymał całego przeniesienia.
  strength_programs: { owner: "athlete_id", toDb: (row) => strengthRowForDb("strength_programs", row) },
  strength_sessions: { owner: "athlete_id", toDb: (row) => strengthRowForDb("strength_sessions", row) },
  strength_prescriptions: { owner: "athlete_id", toDb: (row) => strengthRowForDb("strength_prescriptions", row) },
  strength_exercise_logs: { owner: "athlete_id", toDb: (row) => strengthRowForDb("strength_exercise_logs", row) },
  strength_set_logs: { owner: "athlete_id", toDb: (row) => strengthRowForDb("strength_set_logs", row) },
  // Własna biblioteka ćwiczeń (migracja 20261214090000): tylko właściciel, także bez dostępu trenera.
  strength_library: { owner: "owner_id", toDb: (row) => strengthRowForDb("strength_library", row) },
  // Profil powstaje razem z kontem (trigger); „insert” z repozytorium = uzupełnienie istniejącego wiersza.
  profiles: { owner: "id" },
  activities: {
    owner: "user_id",
    // Dziennik trzyma kod jednostki (np. "P3"); w bazie to FK do catalog_units z id = catalogUnitId(kod).
    toDb: (row) => {
      if (!("catalog_unit_code" in row)) return row;
      const { catalog_unit_code: code, ...rest } = row;
      return { ...rest, catalog_unit_id: typeof code === "string" && getUnit(code) ? catalogUnitId(code) : null };
    },
    fromDb: (row) => ({ ...row, catalog_unit_code: catalogCodeFromId(row.catalog_unit_id as string | null) }),
  },
  activity_streams: {
    owner: "user_id",
    // One stream is tens of kilobytes: 1000 per page would be tens of megabytes in one query (statement timeout).
    pageSize: 50,
    insertReturns: "id, created_at, updated_at",
    // Strumień w wierszu (bez pliku): bucket jak w bazie, ścieżka {user_id}/{activity_id}/stream.json.
    toDb: (row, userId) => {
      const next: Row = { ...row };
      if ("storage_bucket" in next) next.storage_bucket = "activity-files";
      if (typeof next.storage_path === "string" && next.storage_path.startsWith(STREAM_PATH_PREFIX)) {
        next.storage_path = `${userId}/${next.storage_path.slice(STREAM_PATH_PREFIX.length)}`;
      }
      return next;
    },
  },
} as const satisfies Record<string, TableSpec>;

export type AccountTable = keyof typeof TABLE_SPECS;

/**
 * Kolekcje świadomie tylko w urządzeniu (bez zapisu wprost do tabeli):
 * - `consents`, `legal_events` — na koncie zgody i akceptacje idą wyłącznie przez funkcje
 *   `record_consent` / `record_document_acceptance` (dowód z hashem treści, append-only); lokalny wpis to kopia w urządzeniu;
 * - `fuel_products` — własne żele/izotoniki planera fuelingu; tabela dojdzie w osobnej migracji.
 */
export const DEVICE_ONLY_COLLECTIONS: readonly string[] = ["consents", "legal_events", "fuel_products"];

export function isAccountTable(name: string): name is AccountTable {
  return Object.prototype.hasOwnProperty.call(TABLE_SPECS, name);
}

/** Pola z id użytkownika, które repozytoria wypełniają `LOCAL_USER_ID`. */
const USER_FIELDS = ["user_id", "owner_id", "athlete_id", "author_id", "created_by", "updated_by"] as const;
/** Pola nadawane przez serwer — nigdy nie wysyłamy ich w zapisie. */
const SERVER_FIELDS = ["id", "created_at", "updated_at"] as const;
/** Values in one `in (...)` filter: the list travels in the URL (100 ids ≈ 4 KB). */
export const FILTER_CHUNK = 100;
/** Rows in one page of a single column (the server cuts an answer at 1000 rows). */
const COLUMN_PAGE = 1000;
/** The days a filter can name; anything outside is an open end (see `readDays`). */
const FIRST_DAY = "0001-01-01";
const LAST_DAY = "9999-12-31";
/** Rows in one bulk insert. */
const INSERT_CHUNK = 500;

export function chunks<V>(values: readonly V[], size: number): V[][] {
  const out: V[][] = [];
  for (let i = 0; i < values.length; i += size) out.push(values.slice(i, i + size));
  return out;
}

/** Błąd zapytania bez danych osobowych (sam kod Postgres/PostgREST i komunikat). */
export class AccountDataError extends Error {
  constructor(
    readonly table: string,
    readonly code: string | undefined,
    message: string,
  ) {
    super(`${table}: ${message}`);
    this.name = "AccountDataError";
  }
}

/** Naruszenie unikalności (np. drugi wpis tego samego dnia) — migracja traktuje to jako „już jest”. */
export const isUniqueViolation = (error: unknown) => error instanceof AccountDataError && error.code === "23505";

/**
 * Is `saved` (read from the account) the copy of `sent` (a row given to `insert`)? For a write whose answer never came.
 * Compares what the row says, in the shape of the database: the server rounds numbers and writes times its own way,
 * and lists and objects are left out.
 */
export function isCopyOf(table: AccountTable, sent: object, saved: object): boolean {
  const spec: TableSpec = TABLE_SPECS[table];
  const values = spec.toDb ? spec.toDb({ ...sent }, LOCAL_USER_ID) : { ...sent };
  const other = saved as Row;
  const own: readonly string[] = [...USER_FIELDS, ...SERVER_FIELDS, "storage_path"];
  return Object.entries(values).every(([key, value]) => {
    if (own.includes(key) || value === null || value === undefined || typeof value === "object") return true;
    const there = other[key];
    if (typeof value === "number") return there !== null && Math.abs(Number(there) - value) <= 0.06;
    if (typeof value !== "string" || typeof there !== "string") return there === value;
    return there === value || (/^\d\d:\d\d$/.test(value) && there === `${value}:00`) || (/^\d{4}-\d\d-\d\dT/.test(value) && Date.parse(there) === Date.parse(value));
  });
}

export interface SupabaseCollectionOptions {
  /** Id konta; bez niego adapter bierze je z bieżącej sesji. */
  userId?: string;
  /** Jak długo (ms) trzymać wynik pełnego odczytu tabeli; zapis przez tę kolekcję go czyści. Domyślnie 0. */
  cacheMs?: number;
  /** Rozmiar strony przy czytaniu całej tabeli (PostgREST oddaje domyślnie do 1000 wierszy). */
  pageSize?: number;
  /** Columns to read, comma separated (default all). For a reader that needs only some fields of a row. */
  columns?: string;
  /** Relation to read instead of the table (a view with the same rows). Until the database has it, the table is read. */
  readFrom?: string;
  now?: () => number;
}

/** Kolekcja na koncie o tym samym interfejsie co localCollection (tylko wiersze zalogowanego użytkownika). */
export function supabaseCollection<T extends BaseRow>(
  client: WydolniClient,
  table: AccountTable,
  options: SupabaseCollectionOptions = {},
): Collection<T> {
  const spec: TableSpec = TABLE_SPECS[table];
  const db = client as unknown as UntypedClient;
  const pageSize = options.pageSize ?? spec.pageSize ?? 1000;
  const columns = options.columns ?? "*";
  let source: string = options.readFrom ?? table;
  const now = options.now ?? Date.now;
  // All three belong to one account: after a change of user neither kept rows nor a read in progress may be handed over.
  let cache: { userId: string; at: number; rows: T[] } | null = null;
  // A panel screen has several cards that read the same table (or the same row) at once; they share one read.
  let reading: { userId: string; rows: Promise<T[]> } | null = null;
  const readingRows = new Map<string, Promise<T | null>>();
  // Day ranges read lately or still on their way; a range inside one of them needs no request of its own.
  let ranges: { userId: string; at: number; done: boolean; field: string; from: string | null; to: string | null; rows: Promise<T[]> }[] = [];
  let version = 0;

  const forget = () => {
    version++;
    cache = null;
    reading = null;
    readingRows.clear();
    ranges = [];
  };
  /** A write. Reads started before or during it may hold the old rows, so they are forgotten on both sides. */
  async function writing<R>(run: () => Promise<R>): Promise<R> {
    forget();
    try {
      return await run();
    } finally {
      forget();
    }
  }

  async function uid(): Promise<string> {
    if (options.userId) return options.userId;
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new AccountDataError(table, "401", "brak sesji");
    return id;
  }

  const fail = (error: { code?: string; message: string }) => new AccountDataError(table, error.code, error.message);

  /** Lokalne id na id w bazie (profil: LOCAL_USER_ID → auth.uid()). */
  const dbId = (id: string, userId: string) => (id === LOCAL_USER_ID ? userId : id);

  function toDb(row: Row, userId: string, forInsert: boolean): Row {
    const out: Row = {};
    for (const [key, value] of Object.entries(row)) {
      if ((SERVER_FIELDS as readonly string[]).includes(key)) continue;
      if (value === undefined) continue;
      out[key] = (USER_FIELDS as readonly string[]).includes(key) && value === LOCAL_USER_ID ? userId : value;
    }
    // Właściciel zawsze z sesji (RLS i tak odrzuci cudzy), także gdy repozytorium go nie podało.
    if (forInsert && spec.owner !== "id") out[spec.owner] = userId;
    return spec.toDb ? spec.toDb(out, userId) : out;
  }

  function fromDb(raw: Row, userId: string): T {
    const row = spec.fromDb ? spec.fromDb(raw) : { ...raw };
    for (const key of USER_FIELDS) if (row[key] === userId) row[key] = LOCAL_USER_ID;
    if (spec.owner === "id" && row.id === userId) row.id = LOCAL_USER_ID;
    return row as unknown as T;
  }

  /** True once: the database does not have `readFrom` yet, so the caller reads again, from the table. */
  function useTable(from: string, error: { code?: string }): boolean {
    if (from === table || (error.code !== "PGRST205" && error.code !== "42P01")) return false;
    source = table;
    return true;
  }

  /** Every matching row, page by page (PostgREST cuts one answer at 1000 rows without a word). */
  async function readPages(userId: string, field?: string, values?: readonly string[] | { from: string | null; to: string | null }): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += pageSize) {
      const relation = source;
      let query = db.from(relation).select(columns).eq(spec.owner, userId);
      if (field !== undefined && values !== undefined) {
        if ("from" in values) {
          if (values.from !== null) query = query.gte(field, values.from);
          if (values.to !== null) query = query.lte(field, values.to);
        } else {
          query = query.in(field, [...values]);
        }
      }
      const { data, error } = await query
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1);
      if (error && useTable(relation, error)) return readPages(userId, field, values);
      if (error) throw fail(error);
      const page = (data ?? []) as unknown as Row[];
      for (const raw of page) rows.push(fromDb(raw, userId));
      if (page.length < pageSize) return rows;
    }
  }

  async function readAll(): Promise<T[]> {
    const userId = await uid();
    if (cache?.userId === userId && now() - cache.at < (options.cacheMs ?? 0)) return cache.rows;
    if (reading?.userId === userId) return reading.rows;
    const seen = version;
    const mine = { userId, rows: readPages(userId) };
    reading = mine;
    try {
      const rows = await mine.rows;
      if (seen === version && reading === mine) cache = { userId, at: now(), rows };
      return rows;
    } finally {
      // Also after a failure: the next caller asks the database again.
      if (reading === mine) reading = null;
    }
  }

  function readDays(userId: string, field: string, first: string, last: string): Promise<T[]> {
    // Callers write "everything" as 0000-01-01 to 9999-12-31. PostgreSQL has no year 0 and refuses the whole query, so an
    // end that limits nothing is left out; without both ends it is the shared read of the whole table.
    const from = first < FIRST_DAY ? null : first;
    const to = last >= LAST_DAY ? null : last;
    if (from === null && to === null) return readAll();
    ranges = ranges.filter((r) => !r.done || now() - r.at < (options.cacheMs ?? 0));
    const known = ranges.find((r) => r.userId === userId && r.field === field && (r.from === null || (from !== null && r.from <= from)) && (r.to === null || (to !== null && r.to >= to)));
    if (known) return known.rows;
    const entry = { userId, at: now(), done: false, field, from, to, rows: readPages(userId, field, { from, to }) };
    ranges.push(entry);
    entry.rows.then(
      () => {
        entry.at = now();
        entry.done = true;
      },
      () => {
        ranges = ranges.filter((r) => r !== entry); // a failed read is not kept: the next caller asks again
      },
    );
    return entry.rows;
  }

  async function readRow(id: string, userId: string): Promise<T | null> {
    const relation = source;
    const { data, error } = await db.from(relation).select(columns).eq("id", id).eq(spec.owner, userId).maybeSingle();
    if (error && useTable(relation, error)) return readRow(id, userId);
    if (error) throw fail(error);
    return data ? fromDb(data as unknown as Row, userId) : null;
  }

  async function readColumn(field: string): Promise<string[]> {
    const userId = await uid();
    const values: string[] = [];
    // Not `pageSize`: that one is small for tables with big rows, and only one short column is read here.
    for (let from = 0; ; from += COLUMN_PAGE) {
      const relation = source;
      const { data, error } = await db
        .from(relation)
        .select(field)
        .eq(spec.owner, userId)
        .order("id", { ascending: true })
        .range(from, from + COLUMN_PAGE - 1);
      if (error && useTable(relation, error)) return readColumn(field);
      if (error) throw fail(error);
      const page = (data ?? []) as unknown as Row[];
      for (const row of page) values.push(...textOf(row[field]));
      if (page.length < COLUMN_PAGE) return values;
    }
  }

  async function single(query: PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) {
    const { data, error } = await query;
    if (error) throw fail(error);
    return data as Row | null;
  }

  return {
    async list(where) {
      const rows = await readAll();
      return where ? rows.filter(where) : rows.slice();
    },

    async listIn(field, values) {
      if (values.length === 0) return [];
      const userId = await uid();
      const rows: T[] = [];
      for (const part of chunks([...new Set(values)], FILTER_CHUNK)) rows.push(...(await readPages(userId, field, part)));
      return rows.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
    },

    async listBetween(field, from, to, where) {
      const userId = await uid();
      const whole = cache?.userId === userId && now() - cache.at < (options.cacheMs ?? 0) ? cache.rows : null;
      const rows = whole ?? (await readDays(userId, field, from, to));
      return rows.filter((r) => inDays(r, field, from, to) && (where?.(r) ?? true));
    },

    column: (field) => readColumn(field),

    async get(id) {
      const userId = await uid();
      const key = `${userId}/${dbId(id, userId)}`;
      const shared = readingRows.get(key);
      const run = shared ?? readRow(dbId(id, userId), userId);
      if (!shared) readingRows.set(key, run);
      try {
        const row = await run;
        return row ? { ...row } : null;
      } finally {
        if (readingRows.get(key) === run) readingRows.delete(key);
      }
    },

    insert: (row) =>
      writing(async () => {
        const userId = await uid();
        const values = toDb(row as unknown as Row, userId, true);
        const saved =
          spec.owner === "id"
            ? await single(db.from(table).update(values).eq("id", userId).select("*").single())
            : await single(db.from(table).insert(values).select(spec.insertReturns ?? "*").single());
        if (!saved) throw new AccountDataError(table, undefined, "zapis bez wiersza");
        return fromDb(spec.insertReturns ? { ...values, ...saved } : saved, userId);
      }),

    insertMany: (added) =>
      writing(async () => {
        if (added.length === 0) return;
        const userId = await uid();
        for (const part of chunks(added, INSERT_CHUNK)) {
          const { error } = await db.from(table).insert(part.map((row) => toDb(row as unknown as Row, userId, true)));
          if (error) throw fail(error);
        }
      }),

    update: (id, patch, seen) =>
      writing(async () => {
        const userId = await uid();
        const query = db.from(table).update(toDb(patch as unknown as Row, userId, false)).eq("id", dbId(id, userId)).eq(spec.owner, userId);
        // `updated_at` is set by the database on every update, so the version check and the write are one atomic statement.
        const saved = await single((seen ? query.eq("updated_at", seen.updated_at) : query).select("*").maybeSingle());
        if (!saved && seen) throw new RowChangedError(table);
        if (!saved) throw new Error(`Nie ma rekordu ${id} w kolekcji ${table}`);
        return fromDb(saved, userId);
      }),

    remove: (id, seen) =>
      writing(async () => {
        // Profilu nie usuwa się wierszem — tylko razem z kontem (delete_my_account).
        if (spec.owner === "id") return;
        const userId = await uid();
        const query = db.from(table).delete().eq("id", dbId(id, userId)).eq(spec.owner, userId);
        if (seen) {
          const { data, error } = await query.eq("updated_at", seen.updated_at).select("id");
          if (error) throw fail(error);
          if (!data || data.length === 0) throw new RowChangedError(table);
          return;
        }
        const { error } = await query;
        if (error) throw fail(error);
      }),

    removeIn: (field, values) =>
      writing(async () => {
        if (spec.owner === "id") return;
        const userId = await uid();
        for (const part of chunks(values, FILTER_CHUNK)) {
          const { error } = await db.from(table).delete().in(field as string, part).eq(spec.owner, userId);
          if (error) throw fail(error);
        }
      }),

    removeSeen: (seen) =>
      writing(async () => {
        if (spec.owner === "id") return seen.map((row) => row.id);
        const userId = await uid();
        const gone = new Set<string>();
        // Half of the usual number of ids: the address also carries the versions, up to one per row.
        for (const part of chunks(seen, FILTER_CHUNK / 2)) {
          // A row changed since has a newer `updated_at` than any in the list, so the version check and the delete are one statement.
          const versions = [...new Set(part.map((row) => row.updated_at))];
          const { data, error } = await db
            .from(table)
            .delete()
            .in("id", part.map((row) => row.id))
            .in("updated_at", versions)
            .eq(spec.owner, userId)
            .select("id");
          if (error) throw fail(error);
          for (const row of data ?? []) gone.add(String(row.id));
        }
        return seen.map((row) => row.id).filter((id) => !gone.has(id));
      }),

    exportAll: async () => (await readAll()).slice(),

    clear: () =>
      writing(async () => {
        if (spec.owner === "id") return;
        const { error } = await db.from(table).delete().eq(spec.owner, await uid());
        if (error) throw fail(error);
      }),
  };
}

/** Backend zalogowanego użytkownika: kolekcje z tabelą na koncie, po jednej instancji na tabelę (wspólny cache). */
export function supabaseBackend(
  client: WydolniClient,
  userId: string,
  options: Omit<SupabaseCollectionOptions, "userId"> = { cacheMs: 2000 },
): CollectionBackend {
  const collections = new Map<string, Collection<BaseRow>>();
  return {
    userId,
    handles: isAccountTable,
    collection<T extends BaseRow>(name: string): Collection<T> | null {
      if (!isAccountTable(name)) return null;
      let collection = collections.get(name);
      if (!collection) {
        collection = supabaseCollection<BaseRow>(client, name, { ...options, userId });
        collections.set(name, collection);
      }
      return collection as unknown as Collection<T>;
    },
    consents: supabaseConsents(client),
  };
}

/** Zgody konta: odczyt przez RLS (właściciel), zapis przez `record_consent` (tabela bez insert dla klienta). */
function supabaseConsents(client: WydolniClient): AccountConsents {
  return {
    async list() {
      const { data, error } = await client
        .from("consents")
        .select("*")
        .order("created_at", { ascending: true })
        .order("id", { ascending: true });
      if (error) throw new AccountDataError("consents", error.code, error.message);
      return data ?? [];
    },
    async record(entry) {
      const { data, error } = await client.rpc("record_consent", {
        p_purpose: entry.purpose,
        p_granted: entry.granted,
        p_document_version: entry.documentVersion,
        p_text_hash: entry.textHash,
        p_channel: entry.channel,
      });
      if (error) throw new AccountDataError("consents", error.code, error.message);
      return typeof data === "string" ? data : "";
    },
  };
}

/**
 * Źródło konta z sesji Supabase: backend, gdy ktoś jest zalogowany, inaczej null (tryb lokalny).
 * Sesja z pamięci klienta (bez zapytania do serwera) — o dostępie i tak decyduje RLS po stronie bazy.
 */
export function supabaseRemote(client: WydolniClient): RemoteSource {
  let cached: CollectionBackend | null = null;
  return {
    async current() {
      const { data } = await client.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) {
        cached = null;
        return null;
      }
      if (cached?.userId !== userId) cached = supabaseBackend(client, userId);
      return cached;
    },
  };
}
