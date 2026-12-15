// Atrapa klienta Supabase do testów adaptera: tylko to, czego używa supabase.ts / account-remote.ts
// (from → select/insert/update/delete → eq/order/range → single/maybeSingle, rpc, auth.getSession/signOut).
// Naśladuje serwer: id i created_at nadaje „baza”, zapis na cudze konto = 42501, unikalność = 23505.

import type { WydolniClient } from "../supabase";

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { code: string; message: string } | null };

export interface FakeSupabaseOptions {
  userId: string | null;
  /** Unikalne klucze tabel (jak w migracji), np. wellness_days: ["user_id", "day"]. */
  unique?: Record<string, string[][]>;
}

const STRENGTH_TABLES = ["strength_programs", "strength_sessions", "strength_prescriptions", "strength_exercise_logs", "strength_set_logs"];
const OWNER: Record<string, string> = {
  profiles: "id",
  foods: "owner_id",
  strength_library: "owner_id",
  ...Object.fromEntries(STRENGTH_TABLES.map((t) => [t, "athlete_id"])),
};
const DEFAULT_UNIQUE: Record<string, string[][]> = {
  wellness_days: [["user_id", "day"]],
  nutrition_settings: [["user_id"]],
  nutrition_days: [["user_id", "day"]],
  race_results: [["race_id"]],
};

export interface FakeSupabase {
  client: WydolniClient;
  tables: Map<string, Row[]>;
  rpcCalls: { fn: string; args: Row }[];
  setUser(userId: string | null): void;
  /** Następny zapis do tabeli zwróci błąd (np. zerwane połączenie w połowie migracji). */
  failNextInsert(table: string): void;
  rows(table: string): Row[];
}

export function fakeSupabase(options: FakeSupabaseOptions): FakeSupabase {
  let userId = options.userId;
  const tables = new Map<string, Row[]>();
  const unique = { ...DEFAULT_UNIQUE, ...options.unique };
  const failing = new Set<string>();
  const rpcCalls: { fn: string; args: Row }[] = [];
  let seq = 0;

  const rows = (table: string) => {
    let list = tables.get(table);
    if (!list) tables.set(table, (list = []));
    return list;
  };
  const owner = (table: string) => OWNER[table] ?? "user_id";
  const serverId = () => `00000000-0000-4000-9000-${String(++seq).padStart(12, "0")}`;
  const serverTime = () => new Date(Date.UTC(2026, 10, 2, 12, 0, seq)).toISOString();
  const denied = (message: string): Result => ({ data: null, error: { code: "42501", message } });

  class Query implements PromiseLike<Result> {
    private op: "select" | "insert" | "update" | "delete" | null = null;
    private payload: Row = {};
    private filters: [string, unknown][] = [];
    private orders: [string, boolean][] = [];
    private window: [number, number] | null = null;
    private mode: "many" | "single" | "maybe" = "many";

    constructor(private readonly table: string) {}

    select() {
      this.op ??= "select";
      return this;
    }
    insert(values: Row) {
      this.op = "insert";
      this.payload = values;
      return this;
    }
    update(values: Row) {
      this.op = "update";
      this.payload = values;
      return this;
    }
    delete() {
      this.op = "delete";
      return this;
    }
    eq(column: string, value: unknown) {
      this.filters.push([column, value]);
      return this;
    }
    order(column: string, opts: { ascending?: boolean } = {}) {
      this.orders.push([column, opts.ascending !== false]);
      return this;
    }
    range(from: number, to: number) {
      this.window = [from, to];
      return this;
    }
    single() {
      this.mode = "single";
      return this;
    }
    maybeSingle() {
      this.mode = "maybe";
      return this;
    }

    then<A = Result, B = never>(
      onfulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
      onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
    ): PromiseLike<A | B> {
      return Promise.resolve(this.run()).then(onfulfilled, onrejected);
    }

    // RLS: widać i zmienia się tylko własne wiersze (plus współdzielone produkty do odczytu).
    private visible(row: Row) {
      if (!userId) return false;
      if (this.table === "foods" && row.owner_id === null) return this.op === "select";
      return row[owner(this.table)] === userId;
    }

    private matches(row: Row) {
      return this.visible(row) && this.filters.every(([column, value]) => row[column] === value);
    }

    private shape(found: Row[]): Result {
      if (this.mode === "many") return { data: found, error: null };
      if (found.length > 1) return { data: null, error: { code: "PGRST116", message: "many rows" } };
      if (found.length === 0 && this.mode === "single") return { data: null, error: { code: "PGRST116", message: "no rows" } };
      return { data: found[0] ?? null, error: null };
    }

    private violatesUnique(candidate: Row, self?: Row) {
      return (unique[this.table] ?? []).some((keys) =>
        rows(this.table).some((other) => other !== self && keys.every((k) => other[k] === candidate[k])),
      );
    }

    private run(): Result {
      if (!userId) return denied("no session");
      const list = rows(this.table);
      if (this.op === "insert") {
        if (failing.delete(this.table)) return { data: null, error: { code: "08006", message: "connection lost" } };
        const row: Row = { ...this.payload, id: serverId(), created_at: serverTime(), updated_at: serverTime() };
        if (row[owner(this.table)] !== userId) return denied("new row violates row-level security policy");
        if (this.violatesUnique(row)) return { data: null, error: { code: "23505", message: "duplicate key" } };
        list.push(row);
        return this.shape([{ ...row }]);
      }
      if (this.op === "update") {
        const found = list.filter((row) => this.matches(row));
        for (const row of found) {
          const next: Row = { ...row, ...this.payload, updated_at: serverTime() };
          if (next[owner(this.table)] !== userId) return denied("new row violates row-level security policy");
          if (this.violatesUnique(next, row)) return { data: null, error: { code: "23505", message: "duplicate key" } };
          Object.assign(row, next);
        }
        return this.shape(found.map((row) => ({ ...row })));
      }
      if (this.op === "delete") {
        tables.set(this.table, list.filter((row) => !this.matches(row)));
        return { data: null, error: null };
      }
      let found = list.filter((row) => this.matches(row));
      for (const [column, asc] of [...this.orders].reverse()) {
        found = found.slice().sort((a, b) => {
          const x = String(a[column]);
          const y = String(b[column]);
          return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
        });
      }
      if (this.window) found = found.slice(this.window[0], this.window[1] + 1);
      return this.shape(found.map((row) => ({ ...row })));
    }
  }

  const client = {
    auth: {
      async getSession() {
        return { data: { session: userId ? { user: { id: userId } } : null }, error: null };
      },
      async signOut() {
        userId = null;
        return { error: null };
      },
    },
    from: (table: string) => new Query(table),
    async rpc(fn: string, args: Row): Promise<Result> {
      rpcCalls.push({ fn, args });
      if (!userId) return denied("not allowed");
      if (fn === "record_consent") {
        const id = serverId();
        rows("consents").push({
          id,
          created_at: serverTime(),
          user_id: userId,
          purpose: args.p_purpose,
          granted: args.p_granted,
          document_version: args.p_document_version,
          text_hash: args.p_text_hash,
          channel: args.p_channel,
        });
        return { data: id, error: null };
      }
      if (fn === "record_document_acceptance") {
        rows("legal_events").push({
          id: serverId(),
          created_at: serverTime(),
          user_id: userId,
          event_type: "document_accepted",
          document: args.p_document,
          document_version: args.p_document_version,
          document_hash: String(args.p_document_hash).toLowerCase(),
        });
        return { data: null, error: null };
      }
      if (fn === "delete_my_account") {
        if (args.p_confirm !== "USUŃ") return { data: null, error: { code: "22023", message: "confirmation required" } };
        const uid = userId;
        for (const [table, list] of tables) {
          if (table !== "consents") tables.set(table, list.filter((row) => row[owner(table)] !== uid));
        }
        return { data: null, error: null };
      }
      return { data: null, error: { code: "PGRST202", message: `no function ${fn}` } };
    },
  };

  return {
    client: client as unknown as WydolniClient,
    tables,
    rpcCalls,
    setUser(next) {
      userId = next;
    },
    failNextInsert(table) {
      failing.add(table);
    },
    rows,
  };
}

/** Profil, który w prawdziwej bazie zakłada trigger przy rejestracji. */
export function seedProfile(fake: FakeSupabase, id: string, fields: Row = {}): void {
  fake.rows("profiles").push({
    id,
    created_at: "2026-11-01T10:00:00.000Z",
    updated_at: "2026-11-01T10:00:00.000Z",
    display_name: null,
    birth_year: 1990,
    age_confirmed_at: "2026-11-01T10:00:00.000Z",
    height_cm: null,
    level: null,
    user_type: null,
    start_goal: null,
    avatar_path: null,
    bio: null,
    is_public: false,
    locale: "pl",
    public_fields: [],
    username: null,
    ...fields,
  });
}
