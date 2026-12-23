// Atrapa klienta Supabase do testów adaptera: tylko to, czego używa supabase.ts / account-remote.ts
// (from → select/insert/update/delete → eq/order/range → single/maybeSingle, rpc, auth.getSession/signOut).
// Naśladuje serwer: id i created_at nadaje „baza”, zapis na cudze konto = 42501, unikalność = 23505.
// Kolumny jak w migracjach (types.ts jest z nich generowany): zapis nieznanej kolumny = PGRST204, jak w PostgREST.
// `coach_links` jak w RLS i guard_coach_link_update: widzą obie strony, klient zmienia tylko status na 'revoked';
// zaproszenia siłowe przez RPC `create_strength_coach_invite` / `accept_strength_coach_invite`, pełne przez
// `invite_coach` / `invite_athlete` / `accept_invite_as_coach` / `accept_invite_as_athlete` / `coach_invite_details` /
// `coach_invite_preview` (podgląd także bez sesji). Profil drugiej strony widać przy aktywnym połączeniu.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isIsoDate } from "@wydolni/core/calendar";
import { sha256Hex } from "@wydolni/core/sha256";
import type { WydolniClient } from "../supabase";

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { code: string; message: string } | null };

export interface FakeSupabaseOptions {
  userId: string | null;
  /** Unikalne klucze tabel (jak w migracji), np. wellness_days: ["user_id", "day"]. */
  unique?: Record<string, string[][]>;
  /** Adresy e-mail kont (id → e-mail), jak w tokenie JWT — do przyjmowania zaproszeń trenera. */
  emails?: Record<string, string>;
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

const DATE_SHAPED = /^\d{4}-\d{2}-\d{2}$/;
/** Would PostgreSQL refuse this text as a day? It has no year 0 and no 30 February (error 22008). */
const refusedDay = (value: unknown): value is string => typeof value === "string" && DATE_SHAPED.test(value) && (value < "0001-01-01" || !isIsoDate(value));

/** Columns of every table and view, read from the generated types (packages/db checks that they match the migrations). */
export const TABLE_COLUMNS: ReadonlyMap<string, ReadonlySet<string>> = (() => {
  const source = readFileSync(join(import.meta.dirname, "..", "..", "..", "db", "src", "types.ts"), "utf8");
  const tables = new Map<string, Set<string>>();
  for (const [, table, body] of source.matchAll(/^ {6}(\w+): \{\n {8}Row: \{\n([\s\S]*?)^ {8}\}/gm)) {
    tables.set(table!, new Set([...body!.matchAll(/^ {10}(\w+):/gm)].map((m) => m[1]!)));
  }
  return tables;
})();

/** `max_rows` of the project (supabase/config.toml). */
const MAX_ROWS = 1000;

export interface FakeSupabase {
  client: WydolniClient;
  tables: Map<string, Row[]>;
  rpcCalls: { fn: string; args: Row }[];
  setUser(userId: string | null): void;
  /** Następny zapis do tabeli zwróci błąd (np. zerwane połączenie w połowie migracji). */
  failNextInsert(table: string): void;
  /** The next insert is saved, but its answer never comes (the page was closed, the connection dropped). */
  loseNextAnswer(table: string): void;
  /** The next read of the table fails. */
  failNextRead(table: string): void;
  /** Every read that reached the "database", with the filtered columns. */
  reads: { table: string; columns: string[] }[];
  rows(table: string): Row[];
}

export function fakeSupabase(options: FakeSupabaseOptions): FakeSupabase {
  let userId = options.userId;
  const tables = new Map<string, Row[]>();
  const unique = { ...DEFAULT_UNIQUE, ...options.unique };
  const failing = new Set<string>();
  const failingReads = new Set<string>();
  const unanswered = new Set<string>();
  const reads: { table: string; columns: string[] }[] = [];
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
  const linked = (other: string) =>
    rows("coach_links").some(
      (r) => r.status === "active" && ((r.athlete_id === userId && r.coach_id === other) || (r.coach_id === userId && r.athlete_id === other)),
    );
  const invalidInvite: Result = { data: null, error: { code: "22023", message: "invalid or expired invite" } };
  const proofOk = (version: unknown, hash: unknown) => {
    const v = String(version ?? "").trim();
    return v !== "" && v.length <= 40 && /^[0-9a-f]{64}$/.test(String(hash ?? "").toLowerCase());
  };
  const pendingByToken = (token: unknown, direction: string) => {
    const tokenHash = sha256Hex(String(token ?? ""));
    const link = rows("coach_links").find((r) => r.invite_token_hash === tokenHash && r.status === "pending" && (r.direction ?? "athlete_invites_coach") === direction);
    return link && String(link.expires_at) > serverTime() ? link : undefined;
  };
  const displayName = (id: unknown) => {
    const name = rows("profiles").find((p) => p.id === id)?.display_name;
    return typeof name === "string" && name.trim() !== "" ? name.trim() : null;
  };
  const maskEmail = (email: string) => {
    const [local = "", domain = ""] = email.split("@");
    const tld = domain.includes(".") ? `.${domain.split(".").at(-1)}` : "";
    return `${local.slice(0, 1)}***@${domain.slice(0, 1)}***${tld}`;
  };
  const legalEvent = (eventType: string, version: unknown, hash: unknown, metadata: Row) =>
    rows("legal_events").push({
      id: serverId(),
      created_at: serverTime(),
      user_id: userId,
      event_type: eventType,
      document: null,
      document_version: String(version).trim(),
      document_hash: String(hash).toLowerCase(),
      metadata,
    });
  const ALLOWED = ["activities", "plan_read", "plan_write", "zones_read", "zones_write", "races_read", "wellness_read", "strength_read", "strength_write", "nutrition_read"];
  const scopeOf = (value: unknown): string[] | null => {
    const list = Array.isArray(value) ? ALLOWED.filter((p) => (value as unknown[]).includes(p)) : [];
    if (!Array.isArray(value) || list.length === 0 || (value as unknown[]).some((p) => !ALLOWED.includes(String(p)))) return null;
    if (list.includes("plan_write") && !list.includes("plan_read")) return null;
    if (list.includes("zones_write") && !list.includes("zones_read")) return null;
    if (list.includes("strength_write") && !list.includes("strength_read")) return null;
    return list;
  };
  // Jak private.consent_covers_scope: stara wersja zgody nigdy nie daje zones_write.
  const consentCovers = (version: unknown, scope: string[]) => !scope.includes("zones_write") || version === "ZGODA-TRENER-PELNA@0.2-beta";
  const notCovered: Result = { data: null, error: { code: "22023", message: "sharing consent does not cover zones_write" } };
  const newLink = (fields: Row): { id: string; token: string } => {
    const id = serverId();
    const token = sha256Hex(`token-${id}`);
    const created = serverTime();
    rows("coach_links").push({
      id,
      created_at: created,
      updated_at: created,
      coach_id: null,
      athlete_id: null,
      direction: "athlete_invites_coach",
      invite_token_hash: sha256Hex(token),
      status: "pending",
      expires_at: new Date(Date.parse(created) + 7 * 86_400_000).toISOString(),
      accepted_at: null,
      revoked_at: null,
      ...fields,
    });
    return { id, token };
  };

  class Query implements PromiseLike<Result> {
    private op: "select" | "insert" | "update" | "delete" | null = null;
    private payload: Row = {};
    private bulk: Row[] | null = null;
    private returning = false;
    private filters: [string, (value: unknown) => boolean][] = [];
    private orders: [string, boolean][] = [];
    private window: [number, number] | null = null;
    /** A day the database cannot read: the whole statement fails, whatever rows there are. */
    private badDay: string | null = null;
    /** A written column the table does not have: the API refuses the whole request. */
    private badColumn: string | null = null;
    private mode: "many" | "single" | "maybe" = "many";

    constructor(private readonly table: string) {}

    select() {
      if (this.op !== null) this.returning = true;
      this.op ??= "select";
      return this;
    }
    insert(values: Row | Row[]) {
      this.op = "insert";
      this.checkDays([values].flat().flatMap((row) => Object.values(row)));
      this.checkColumns([values].flat());
      if (Array.isArray(values)) this.bulk = values;
      else this.payload = values;
      return this;
    }
    update(values: Row) {
      this.op = "update";
      this.checkDays(Object.values(values));
      this.checkColumns([values]);
      this.payload = values;
      return this;
    }
    delete() {
      this.op = "delete";
      return this;
    }
    private checkColumns(written: readonly Row[]) {
      const columns = TABLE_COLUMNS.get(this.table);
      this.badColumn ??= written.flatMap((row) => Object.keys(row)).find((key) => !columns?.has(key)) ?? null;
    }
    private checkDays(values: readonly unknown[]) {
      this.badDay ??= values.find(refusedDay) ?? null;
    }
    eq(column: string, value: unknown) {
      this.checkDays([value]);
      this.filters.push([column, (v) => v === value]);
      return this;
    }
    in(column: string, values: readonly unknown[]) {
      this.checkDays(values);
      this.filters.push([column, (v) => values.includes(v)]);
      return this;
    }
    gte(column: string, value: string) {
      this.checkDays([value]);
      this.filters.push([column, (v) => String(v) >= value]);
      return this;
    }
    lte(column: string, value: string) {
      this.checkDays([value]);
      this.filters.push([column, (v) => String(v) <= value]);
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
      if (this.table === "coach_links") return row.athlete_id === userId || row.coach_id === userId;
      if (this.table === "linked_profiles") return this.op === "select" && linked(String(row.id));
      return row[owner(this.table)] === userId;
    }

    private matches(row: Row) {
      return this.visible(row) && this.filters.every(([column, test]) => test(row[column]));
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
      if (this.badDay !== null) return { data: null, error: { code: "22008", message: `date/time field value out of range: "${this.badDay}"` } };
      if (this.badColumn !== null) return { data: null, error: { code: "PGRST204", message: `Could not find the '${this.badColumn}' column of '${this.table}' in the schema cache` } };
      const list = rows(this.table === "linked_profiles" ? "profiles" : this.table);
      if (this.op === "insert") {
        if (failing.delete(this.table)) return { data: null, error: { code: "08006", message: "connection lost" } };
        // One statement: when any row is refused, none of them is saved.
        const added: Row[] = (this.bulk ?? [this.payload]).map((values) => ({ ...values, id: serverId(), created_at: serverTime(), updated_at: serverTime() }));
        if (added.some((row) => row[owner(this.table)] !== userId)) return denied("new row violates row-level security policy");
        // Like the check of `activity_streams` in the migrations: {user_id}/{activity_id}/…
        if (this.table === "activity_streams" && added.some((row) => !String(row.storage_path).startsWith(`${row.user_id}/${row.activity_id}/`)))
          return { data: null, error: { code: "23514", message: "violates check constraint activity_streams_check" } };
        if (this.table === "strength_prescriptions" && added.some((row) => row.exercise === ""))
          return { data: null, error: { code: "23514", message: "violates check constraint strength_prescriptions_exercise_check" } };
        if (added.some((row) => this.violatesUnique(row))) return { data: null, error: { code: "23505", message: "duplicate key" } };
        list.push(...added);
        if (unanswered.delete(this.table)) return { data: null, error: { code: "", message: "fetch failed" } };
        return this.returning ? this.shape(added.map((row) => ({ ...row }))) : { data: null, error: null };
      }
      if (this.op === "update" && this.table === "coach_links") {
        const found = list.filter((row) => this.matches(row));
        const keys = Object.keys(this.payload);
        for (const row of found) {
          if (keys.some((k) => k !== "status") || this.payload.status !== "revoked" || row.status === "revoked") {
            return denied("coach link can only be revoked");
          }
          Object.assign(row, { status: "revoked", revoked_at: serverTime(), invite_token_hash: null, updated_at: serverTime() });
        }
        return this.shape(found.map((row) => ({ ...row })));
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
        const removed = list.filter((row) => this.matches(row));
        tables.set(this.table, list.filter((row) => !removed.includes(row)));
        return this.returning ? this.shape(removed) : { data: null, error: null };
      }
      reads.push({ table: this.table, columns: this.filters.map(([column]) => column) });
      if (failingReads.delete(this.table)) return { data: null, error: { code: "08006", message: "connection lost" } };
      let found = list.filter((row) => this.matches(row));
      for (const [column, asc] of [...this.orders].reverse()) {
        found = found.slice().sort((a, b) => {
          const x = String(a[column]);
          const y = String(b[column]);
          return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
        });
      }
      if (this.window) found = found.slice(this.window[0], this.window[1] + 1);
      found = found.slice(0, MAX_ROWS); // PostgREST cuts a longer answer without an error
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
      if (fn === "coach_invite_preview") {
        const token = String(args.p_token ?? "");
        const link = /^[0-9a-f]{64}$/.test(token)
          ? (pendingByToken(token, "athlete_invites_coach") ?? pendingByToken(token, "coach_invites_athlete"))
          : undefined;
        if (!link) return { data: [{ valid: false, direction: null, email_masked: null, inviter_name: null }], error: null };
        const inviter = link.direction === "coach_invites_athlete" ? link.coach_id : link.athlete_id;
        return {
          data: [{ valid: true, direction: link.direction, email_masked: maskEmail(String(link.invited_email)), inviter_name: displayName(inviter) }],
          error: null,
        };
      }
      if (!userId) return denied("not allowed");
      const myEmail = (options.emails?.[userId] ?? "").toLowerCase();
      if (fn === "invite_coach" || fn === "invite_athlete") {
        const coachSide = fn === "invite_athlete";
        if (!(coachSide ? proofOk(args.p_terms_version, args.p_terms_hash) : proofOk(args.p_consent_version, args.p_consent_hash))) {
          return { data: null, error: { code: "22023", message: coachSide ? "coach terms not confirmed" : "sharing consent not confirmed" } };
        }
        const scope = scopeOf(args.p_permissions);
        if (!scope) return { data: null, error: { code: "22023", message: "invalid scope" } };
        if (!coachSide && !consentCovers(args.p_consent_version, scope)) return notCovered;
        const email = String(args.p_email ?? "").trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { data: null, error: { code: "22023", message: "invalid email" } };
        if (email === myEmail) return { data: null, error: { code: "22023", message: "cannot invite yourself" } };
        const mine = rows("coach_links").filter((r) =>
          r.status === "pending" && (coachSide ? r.coach_id === userId && r.direction === "coach_invites_athlete" : r.athlete_id === userId),
        );
        if (mine.length >= 10) return { data: null, error: { code: "54000", message: "too many pending invites" } };
        const made = newLink(
          coachSide
            ? { coach_id: userId, direction: "coach_invites_athlete", invited_email: email, permissions: scope }
            : { athlete_id: userId, invited_email: email, permissions: scope },
        );
        if (coachSide) legalEvent("coach_terms_confirmed", args.p_terms_version, args.p_terms_hash, { coach_link_id: made.id, direction: "coach_invites_athlete" });
        else legalEvent("coach_sharing_consented", args.p_consent_version, args.p_consent_hash, { coach_link_id: made.id, permissions: scope, direction: "athlete_invites_coach" });
        return { data: [{ link_id: made.id, token: made.token }], error: null };
      }
      if (fn === "coach_invite_details") {
        const token = args.p_token;
        const link = pendingByToken(token, "athlete_invites_coach") ?? pendingByToken(token, "coach_invites_athlete");
        if (!link || link.invited_email !== myEmail) return { data: [], error: null };
        const inviter = link.direction === "coach_invites_athlete" ? link.coach_id : link.athlete_id;
        return {
          data: [{ link_id: link.id, direction: link.direction, inviter_name: displayName(inviter), permissions: link.permissions, expires_at: link.expires_at }],
          error: null,
        };
      }
      if (fn === "accept_invite_as_coach") {
        if (!proofOk(args.p_terms_version, args.p_terms_hash)) return { data: null, error: { code: "22023", message: "coach terms not confirmed" } };
        const link = pendingByToken(args.p_token, "athlete_invites_coach");
        if (!link || link.invited_email !== myEmail || link.athlete_id === userId) return invalidInvite;
        const now = serverTime();
        for (const r of rows("coach_links")) {
          if (r.athlete_id === link.athlete_id && r.coach_id === userId && r.status === "active") Object.assign(r, { status: "revoked", revoked_at: now });
        }
        Object.assign(link, { coach_id: userId, status: "active", accepted_at: now, invite_token_hash: null, updated_at: now });
        legalEvent("coach_terms_confirmed", args.p_terms_version, args.p_terms_hash, { coach_link_id: link.id, direction: "athlete_invites_coach" });
        return { data: link.id, error: null };
      }
      if (fn === "accept_invite_as_athlete") {
        if (!proofOk(args.p_consent_version, args.p_consent_hash)) return { data: null, error: { code: "22023", message: "sharing consent not confirmed" } };
        const link = pendingByToken(args.p_token, "coach_invites_athlete");
        if (!link || link.invited_email !== myEmail || link.coach_id === userId) return invalidInvite;
        const scope = scopeOf(args.p_permissions);
        if (!scope || scope.some((p) => !(link.permissions as string[]).includes(p))) return { data: null, error: { code: "22023", message: "invalid scope" } };
        if (!consentCovers(args.p_consent_version, scope)) return notCovered;
        const now = serverTime();
        for (const r of rows("coach_links")) {
          if (r.athlete_id === userId && r.coach_id === link.coach_id && r.status === "active") Object.assign(r, { status: "revoked", revoked_at: now });
        }
        Object.assign(link, { athlete_id: userId, permissions: scope, status: "active", accepted_at: now, invite_token_hash: null, updated_at: now });
        legalEvent("coach_sharing_consented", args.p_consent_version, args.p_consent_hash, { coach_link_id: link.id, permissions: scope, direction: "coach_invites_athlete" });
        return { data: link.id, error: null };
      }
      if (fn === "allow_coach_zones_write" || fn === "withdraw_coach_zones_write") {
        const allow = fn === "allow_coach_zones_write";
        if (allow && (args.p_consent_version !== "ZGODA-TRENER-STREFY@0.1-beta" || !proofOk(args.p_consent_version, args.p_consent_hash))) {
          return { data: null, error: { code: "22023", message: "zones consent not confirmed" } };
        }
        const link = rows("coach_links").find((r) => r.id === args.p_link_id && r.athlete_id === userId && r.status === "active");
        if (!link) return { data: null, error: { code: "22023", message: "invalid link" } };
        const before = link.permissions as string[];
        if (allow && !before.includes("zones_read")) return { data: null, error: { code: "22023", message: "invalid scope" } };
        if (before.includes("zones_write") === allow) return { data: null, error: null };
        link.permissions = allow ? ALLOWED.filter((p) => p === "zones_write" || before.includes(p)) : before.filter((p) => p !== "zones_write");
        if (allow) legalEvent("coach_sharing_consented", args.p_consent_version, args.p_consent_hash, { coach_link_id: link.id, permissions: link.permissions, added: ["zones_write"] });
        else rows("legal_events").push({ id: serverId(), created_at: serverTime(), user_id: userId, event_type: "coach_sharing_withdrawn", metadata: { coach_link_id: link.id, permissions: link.permissions, removed: ["zones_write"] } });
        return { data: null, error: null };
      }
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
      if (fn === "create_strength_coach_invite") {
        const email = String(args.p_email ?? "").trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { data: null, error: { code: "22023", message: "invalid email" } };
        if (options.emails?.[userId]?.toLowerCase() === email) {
          return { data: null, error: { code: "22023", message: "cannot invite yourself" } };
        }
        const pending = rows("coach_links").filter((r) => r.athlete_id === userId && r.status === "pending");
        if (pending.length >= 10) return { data: null, error: { code: "54000", message: "too many pending invites" } };
        const id = serverId();
        const token = sha256Hex(`token-${id}`);
        const created = serverTime();
        rows("coach_links").push({
          id,
          created_at: created,
          updated_at: created,
          athlete_id: userId,
          coach_id: null,
          direction: "athlete_invites_coach",
          invited_email: email,
          invite_token_hash: sha256Hex(token),
          permissions: ["strength_read", "strength_write"],
          status: "pending",
          expires_at: new Date(Date.parse(created) + 7 * 86_400_000).toISOString(),
          accepted_at: null,
          revoked_at: null,
        });
        return { data: [{ link_id: id, token }], error: null };
      }
      if (fn === "accept_strength_coach_invite") {
        const version = String(args.p_terms_version ?? "").trim();
        const hash = String(args.p_terms_hash ?? "").toLowerCase();
        if (version === "" || version.length > 40 || !/^[0-9a-f]{64}$/.test(hash)) {
          return { data: null, error: { code: "22023", message: "coach terms not confirmed" } };
        }
        const tokenHash = sha256Hex(String(args.p_token ?? ""));
        const link = rows("coach_links").find((r) => r.invite_token_hash === tokenHash && r.status === "pending");
        const invalid: Result = { data: null, error: { code: "22023", message: "invalid or expired invite" } };
        const perms = (link?.permissions ?? []) as string[];
        if (!link || perms.length === 0 || perms.some((p) => p !== "strength_read" && p !== "strength_write")) return invalid;
        const now = serverTime();
        if (String(link.expires_at) <= now || link.athlete_id === userId) return invalid;
        if (link.invited_email !== (options.emails?.[userId] ?? "").toLowerCase()) return invalid;
        Object.assign(link, { coach_id: userId, status: "active", accepted_at: now, invite_token_hash: null, updated_at: now });
        rows("legal_events").push({
          id: serverId(),
          created_at: now,
          user_id: userId,
          event_type: "coach_terms_confirmed",
          document: null,
          document_version: version,
          document_hash: hash,
          metadata: { coach_link_id: link.id },
        });
        return { data: link.id, error: null };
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
    loseNextAnswer(table) {
      unanswered.add(table);
    },
    failNextRead(table) {
      failingReads.add(table);
    },
    reads,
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
