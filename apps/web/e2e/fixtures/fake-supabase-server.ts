import { createServer, type Server } from "node:http";
import { gzipSync } from "node:zlib";
import { matches, stamp, type Db, type Row } from "./fake-supabase";

// Read-only HTTP stand-in for PostgREST. Unlike the Playwright routes of fake-supabase.ts, its answers go through the
// browser's network, so the emulated slow connection applies to them (panel-speed.spec.ts). It keeps no writes.

const RESERVED = ["select", "order", "limit", "offset", "columns"];

export function startFakeSupabaseServer(db: Db, userId: string, port = 54399): Promise<Server> {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*, authorization, apikey, content-type, x-client-info, accept-profile, content-profile, range, prefer",
    "access-control-allow-methods": "GET,HEAD,POST,PATCH,DELETE,OPTIONS",
    "access-control-expose-headers": "*",
    "access-control-max-age": "7200",
  };
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { ...cors, "content-type": "application/json", "content-encoding": "gzip" });
      res.end(gzipSync(JSON.stringify(body), { level: 1 }));
    };
    if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
    if (url.pathname === "/auth/v1/user") return json(200, { id: userId, aud: "authenticated", role: "authenticated", email: "runner@example.test", app_metadata: {}, user_metadata: {}, created_at: stamp });
    const table = /^\/rest\/v1\/(\w+)/.exec(url.pathname)?.[1];
    if (!table || req.method !== "GET") return json(200, {});
    const filters = [...url.searchParams.entries()].filter(([k]) => !RESERVED.includes(k));
    const columns = url.searchParams.get("select") ?? "*";
    let rows: Row[] = (db[table === "linked_profiles" ? "profiles" : table] ?? []).filter((r) => filters.every(([k, v]) => matches(r, k, v)));
    rows = rows.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)) || a.id.localeCompare(b.id));
    const offset = Number(url.searchParams.get("offset") ?? 0);
    rows = rows.slice(offset, offset + Math.min(Number(url.searchParams.get("limit") ?? 1000), 1000));
    if (/^[\w\s,]+$/.test(columns)) {
      const keep = columns.split(",").map((c) => c.trim());
      rows = rows.map((r) => Object.fromEntries(keep.map((k) => [k, r[k]])) as Row);
    }
    if (!(req.headers.accept ?? "").includes("vnd.pgrst.object")) return json(200, rows);
    return rows.length === 1 ? json(200, rows[0]) : json(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}
