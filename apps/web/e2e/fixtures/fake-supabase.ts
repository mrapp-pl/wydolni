import type { BrowserContext, Route } from "@playwright/test";
import { isIsoDate } from "@wydolni/core/calendar";

// In-memory stand-in for the PostgREST calls of the coach screens (Playwright routes on a dummy project URL) and a
// fake session cookie. Used by e2e specs that run only when the web app was built with
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=e2e NEXT_PUBLIC_LOCAL_MODE=true
// It does not model RLS (pgTAP covers that): every row of a table is visible, filters narrow it.

export const SUPABASE = "http://127.0.0.1:54399";
export const CONFIGURED = process.env.NEXT_PUBLIC_SUPABASE_URL === SUPABASE;

export type Row = Record<string, unknown> & { id: string };
export type Db = Record<string, Row[]>;
export type Write = { method: string; table: string; body: unknown };

export const stamp = "2026-12-14T10:00:00.000Z";
export const base = (id: string) => ({ id, created_at: stamp, updated_at: stamp });

/** A day PostgreSQL refuses (no year 0, no 30 February): the real API answers the whole request with 400 and code 22008. */
const refusedDay = (arg: string) => /^\d{4}-\d{2}-\d{2}$/.test(arg) && (arg < "0001-01-01" || !isIsoDate(arg));

export function matches(row: Row, key: string, expr: string): boolean {
  const [op, ...rest] = expr.split(".");
  const arg = rest.join(".");
  const value = row[key];
  if (op === "eq") return String(value) === arg;
  if (op === "gte") return String(value) >= arg;
  if (op === "lte") return String(value) <= arg;
  if (op === "neq") return value !== null && value !== undefined && String(value) !== arg;
  if (op === "is") return arg === "null" ? value === null || value === undefined : String(value) === arg;
  if (op === "not") return !matches(row, key, arg);
  if (op === "gt") return value !== null && value !== undefined && String(value) > arg;
  if (op === "gte") return value !== null && value !== undefined && String(value) >= arg;
  if (op === "in") return arg.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(value));
  if (op === "cs") {
    const wanted = arg.replace(/^\{|\}$/g, "").split(",");
    return Array.isArray(value) && wanted.every((w) => value.map(String).includes(w));
  }
  if (op === "ov") {
    const wanted = arg.replace(/^\{|\}$/g, "").split(",");
    return Array.isArray(value) && value.some((v) => wanted.includes(String(v)));
  }
  return true;
}

/** In-memory stand-in for the few PostgREST calls the coach screens make (eq / is / in / ov filters, insert, update, delete). */
export async function installFakeSupabase(context: BrowserContext, db: Db, writes: Write[], userId: string) {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-expose-headers": "*",
  };
  let counter = 100;
  await context.route(`${SUPABASE}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const json = (status: number, body: unknown) => route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (url.pathname === "/auth/v1/user") return json(200, { id: userId, aud: "authenticated", role: "authenticated", email: "coach@example.test", app_metadata: {}, user_metadata: {}, created_at: stamp });
    const table = /^\/rest\/v1\/(\w+)/.exec(url.pathname)?.[1];
    if (!table) return json(200, {});
    const rows = (db[table === "linked_profiles" ? "profiles" : table] ??= []);
    const filters = [...url.searchParams.entries()].filter(([k]) => !["select", "order", "limit", "offset", "columns"].includes(k));
    const badDay = filters.map(([, v]) => v.slice(v.indexOf(".") + 1)).find(refusedDay);
    if (badDay !== undefined) return json(400, { code: "22008", message: `date/time field value out of range: "${badDay}"` });
    const selected = () => rows.filter((r) => filters.every(([k, v]) => matches(r, k, v)));
    const wantsObject = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const respond = (list: Row[]) => (wantsObject ? (list.length === 1 ? json(200, list[0]) : json(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" })) : json(200, list));
    const body = req.postDataJSON() as Row | Row[] | null;
    if (req.method() !== "GET") writes.push({ method: req.method(), table, body });
    if (req.method() === "GET") {
      const range = /(\d+)-(\d+)/.exec(req.headers()["range"] ?? "");
      const sorted = [...selected()].sort((a, b) => a.id.localeCompare(b.id));
      return respond(range ? sorted.slice(Number(range[1]), Number(range[2]) + 1) : sorted);
    }
    if (req.method() === "POST") {
      // New rows get the current time (threads sort by it) and the column defaults the screens filter on.
      const now = new Date().toISOString();
      const defaults =
        table === "comments"
          ? { status: "visible", edited_at: null }
          : table === "plan_days"
            ? { status: "planned", position: 0, phase: null, race_id: null, athlete_note: null, coach_note: null, created_by: userId, updated_by: userId }
            : {};
      const made = (Array.isArray(body) ? body : [body ?? {}]).map((r) => ({ ...base(`n${++counter}`), created_at: now, updated_at: now, ...defaults, ...r }) as Row);
      rows.push(...made);
      return wantsObject ? respond(made) : json(201, made);
    }
    if (req.method() === "PATCH") {
      const hit = selected();
      // The plan's trigger records who changed the day, whatever the client sent.
      const author = table === "plan_days" ? { updated_by: userId } : {};
      for (const r of hit) Object.assign(r, body, author, { updated_at: new Date().toISOString() });
      return respond(hit);
    }
    if (req.method() === "DELETE") {
      const hit = selected();
      db[table] = rows.filter((r) => !hit.includes(r));
      return json(200, hit);
    }
    return json(405, {});
  });
}

export async function signIn(context: BrowserContext, userId: string, modules: string[]) {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: userId, aud: "authenticated", role: "authenticated", exp })}.sig`;
  const session = { access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: exp, user: { id: userId, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: stamp } };
  await context.addCookies([{ name: "sb-127-auth-token", value: `base64-${b64(session)}`, url: "http://127.0.0.1:3100" }]);
  await context.addInitScript((m) => window.localStorage.setItem("wydolni:modules", JSON.stringify(m)), modules);
}

