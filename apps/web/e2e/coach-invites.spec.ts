import { mkdirSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { expect, test, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";

// Coach ↔ athlete invites (owner decisions 21.12.2026): settings card "Trener", the coach's "Zaproś podopiecznego"
// card and the accept page (signed out and signed in, both directions). No Supabase: the page talks to a tiny
// in-memory PostgREST stand-in (Playwright routes on a dummy project URL) and a fake session cookie. Runs only when
// the web app was built with
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=e2e NEXT_PUBLIC_LOCAL_MODE=true
//   NEXT_PUBLIC_COACH_INVITES_ENABLED=true
// RLS and the RPCs themselves are covered by pgTAP (18_coach_invites_full), not here.
// The "send link" test also needs the server action to reach a fake Supabase: build with
//   NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3100, then run with E2E_INVITE_SERVER=1 and a dummy (never real) value
//   of the server-only service key in the environment of `next start` (see .env.example);
// the spec then answers the server's own calls from a tiny HTTP stand-in on the dummy Supabase port.
// Screenshots (light, dark, 390 px) when INVITE_SHOTS=1, into INVITE_SHOTS_DIR or test-results/coach-invites/.
const SUPABASE = "http://127.0.0.1:54399";
const CONFIGURED = process.env.NEXT_PUBLIC_SUPABASE_URL === SUPABASE && process.env.NEXT_PUBLIC_COACH_INVITES_ENABLED === "true";
const OUT = process.env.INVITE_SHOTS_DIR ?? join(process.cwd(), "test-results", "coach-invites");
const SHOTS = process.env.INVITE_SHOTS === "1";

const COACH = "00000000-0000-4000-8000-0000000000c0";
const ANNA = "00000000-0000-4000-8000-0000000000a1";
const TOKEN = "a".repeat(64);
const SERVER_SIDE = process.env.E2E_INVITE_SERVER === "1";
const FULL = ["activities", "plan_read", "plan_write", "zones_read", "races_read", "wellness_read", "strength_read", "strength_write", "nutrition_read"];

test.skip(!CONFIGURED, "needs the web build with the dummy Supabase URL and the invite flag (see the header of this file)");
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

type Row = Record<string, unknown> & { id: string };
type Db = Record<string, Row[]>;
type Rpc = Record<string, (body: Record<string, unknown>) => unknown>;

const stamp = "2026-12-20T10:00:00.000Z";
const later = "2099-12-27T10:00:00.000Z";
const base = (id: string) => ({ id, created_at: stamp, updated_at: stamp });

function seed(): Db {
  return {
    coach_links: [
      { ...base("l1"), coach_id: COACH, athlete_id: ANNA, status: "active", direction: "athlete_invites_coach", invited_email: "trener@example.test", permissions: FULL, accepted_at: stamp, expires_at: later, revoked_at: null },
      { ...base("l2"), coach_id: COACH, athlete_id: null, status: "pending", direction: "coach_invites_athlete", invited_email: "bartek@example.test", permissions: FULL, accepted_at: null, expires_at: later, revoked_at: null },
    ],
    profiles: [
      { id: COACH, display_name: "Marek Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "coach", modules: ["running", "strength", "coach"] },
      { id: ANNA, display_name: "Anna Kowalska", birth_year: 1992, age_confirmed_at: stamp, user_type: "runner", modules: ["running", "strength"] },
    ],
    legal_events: [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()].map((d, i) => ({
      ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256,
    })),
  };
}

function matches(row: Row, key: string, expr: string): boolean {
  const [op, ...rest] = expr.split(".");
  const arg = rest.join(".");
  const value = row[key];
  if (op === "eq") return String(value) === arg;
  if (op === "in") return arg.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(value));
  return true;
}

/** In-memory stand-in for the PostgREST calls of these screens (eq / in filters, update, RPCs from `rpc`). */
async function installFakeSupabase(context: BrowserContext, db: Db, rpc: Rpc, calls: { name: string; body: unknown }[], user: { id: string; email: string }) {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-expose-headers": "*",
  };
  await context.route(`${SUPABASE}/**`, async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const json = (status: number, body: unknown) => route.fulfill({ status, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (url.pathname === "/auth/v1/user") return json(200, { id: user.id, aud: "authenticated", role: "authenticated", email: user.email, app_metadata: {}, user_metadata: {}, created_at: stamp });
    const fn = /^\/rest\/v1\/rpc\/(\w+)/.exec(url.pathname)?.[1];
    if (fn) {
      const body = (req.postDataJSON() ?? {}) as Record<string, unknown>;
      calls.push({ name: fn, body });
      const handler = rpc[fn];
      return handler ? json(200, handler(body)) : json(404, { code: "PGRST202", message: "not found" });
    }
    const table = /^\/rest\/v1\/(\w+)/.exec(url.pathname)?.[1];
    if (!table) return json(200, {});
    const rows = (db[table === "linked_profiles" ? "profiles" : table] ??= []);
    const filters = [...url.searchParams.entries()].filter(([k]) => !["select", "order", "limit", "offset", "columns"].includes(k));
    const selected = () => rows.filter((r) => filters.every(([k, v]) => matches(r, k, v)));
    const wantsObject = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const respond = (list: Row[]) => (wantsObject ? (list.length === 1 ? json(200, list[0]) : json(406, { code: "PGRST116", message: "no rows" })) : json(200, list));
    if (req.method() === "GET") return respond([...selected()].sort((a, b) => a.id.localeCompare(b.id)));
    if (req.method() === "PATCH") {
      const hit = selected();
      for (const r of hit) Object.assign(r, req.postDataJSON() as Row, { updated_at: new Date().toISOString() });
      return respond(hit);
    }
    return json(405, {});
  });
}

async function signIn(context: BrowserContext, userId: string, email: string, modules: string[]) {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: userId, email, aud: "authenticated", role: "authenticated", exp })}.sig`;
  const session = { access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: exp, user: { id: userId, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: stamp } };
  await context.addCookies([{ name: "sb-127-auth-token", value: `base64-${b64(session)}`, url: "http://127.0.0.1:3100" }]);
  await context.addInitScript((m) => window.localStorage.setItem("wydolni:modules", JSON.stringify(m)), modules);
}

/** Light and dark shot of `target` (a card) or the whole page. */
async function shot(page: Page, name: string, target?: Locator): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(400);
    const path = join(OUT, `${name}--390${scheme === "dark" ? "-dark" : ""}.png`);
    // The fixed bottom bar (and, over a card, the sticky header) would cover content in the shot.
    const hide = ".fixed.bottom-0 { visibility: hidden !important; }";
    if (target) await target.screenshot({ path, style: `${hide} header { visibility: hidden !important; }` });
    else await page.screenshot({ path, fullPage: true, style: hide });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

const preview = (direction: string) => () => [{ valid: true, direction, email_masked: "a***@e***.test", inviter_name: direction === "coach_invites_athlete" ? "Marek Trener" : "Anna Kowalska" }];
const details = (direction: string, permissions: string[]) => () => [{ link_id: "l9", direction, inviter_name: direction === "coach_invites_athlete" ? "Marek Trener" : "Anna Kowalska", permissions, expires_at: later }];

test("athlete: settings card lists the coach with scope, creates a full-scope invite link with consent", async ({ page, context }) => {
  const db = seed();
  const calls: { name: string; body: unknown }[] = [];
  await installFakeSupabase(context, db, { invite_coach: () => [{ link_id: "l3", token: "b".repeat(64) }] }, calls, { id: ANNA, email: "anna@example.test" });
  await signIn(context, ANNA, "anna@example.test", ["running", "strength"]);

  await page.goto("/app/ustawienia");
  const card = page.locator('[aria-labelledby="settings-coach"]');
  await expect(card.getByText("Marek Trener")).toBeVisible();
  await expect(card.getByText(/^Zakres: /)).toBeVisible();
  await card.scrollIntoViewIfNeeded();
  await noHorizontalScroll(page);
  await shot(page, "settings-card", card);

  await card.getByLabel("Adres e-mail trenera").fill("nowy.trener@example.test");
  await card.getByRole("checkbox", { name: /Wyrażam zgodę/ }).check();
  await card.getByRole("button", { name: "Utwórz link" }).click();
  await expect(card.getByText("Link dla trenera")).toBeVisible();
  const sent = calls.find((c) => c.name === "invite_coach")?.body as Record<string, unknown>;
  expect([...(sent.p_permissions as string[])].sort()).toEqual([...FULL].sort());
  expect(sent.p_consent_version).toBe("ZGODA-TRENER-PELNA@0.2-beta");
  expect(String(sent.p_consent_hash)).toMatch(/^[0-9a-f]{64}$/);
  await shot(page, "settings-card-link", card);
});

test("coach: invite-athlete card on the athletes page", async ({ page, context }) => {
  const db = seed();
  await installFakeSupabase(context, db, {}, [], { id: COACH, email: "trener@example.test" });
  await signIn(context, COACH, "trener@example.test", ["running", "strength", "coach"]);

  await page.goto("/app/trener/podopieczni");
  const card = page.locator('[aria-labelledby="invite-athlete"]');
  await expect(card.getByText("bartek@example.test")).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "coach-invite-athlete-card", card);
});

test("accept page, signed out: masked address, create-account form and log-in link", async ({ page, context }) => {
  await installFakeSupabase(context, seed(), { coach_invite_preview: preview("coach_invites_athlete") }, [], { id: ANNA, email: "anna@example.test" });

  await page.goto(`/app/zaproszenie/${TOKEN}`);
  await expect(page).toHaveURL(new RegExp(`/app/zaproszenie/${TOKEN}$`));
  await expect(page.getByText("Marek Trener zaprasza Cię jako podopiecznego.")).toBeVisible();
  await expect(page.getByText("Zaproszenie jest dla adresu a***@e***.test.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Wyślij link" })).toBeVisible();
  await expect(page.getByLabel(/Hasło/)).toHaveCount(0);
  await noHorizontalScroll(page);
  await shot(page, "accept-signed-out");
});

test.describe("accept page, signed out: the link goes by e-mail (mailbox proof), no password, no confirmed account", () => {
  test.skip(!SERVER_SIDE, "needs E2E_INVITE_SERVER=1, a dummy service key and a build with NEXT_PUBLIC_SITE_URL (see the header)");
  const seen: { method: string; path: string; body: unknown }[] = [];
  let server: Server;

  test.beforeAll(async () => {
    // The server action talks to Supabase from Node (not the browser), so Playwright routes do not see it.
    server = createServer((req, res) => {
      let raw = "";
      req.on("data", (chunk: Buffer) => (raw += chunk.toString()));
      req.on("end", () => {
        const path = req.url ?? "";
        seen.push({ method: req.method ?? "", path, body: raw ? (JSON.parse(raw) as unknown) : null });
        res.setHeader("content-type", "application/json");
        if (path.startsWith("/rest/v1/rpc/coach_invite_preview")) return res.end(JSON.stringify(preview("coach_invites_athlete")()));
        if (path.startsWith("/rest/v1/rpc/coach_invite_email_matches")) return res.end("true");
        if (path.startsWith("/auth/v1/invite")) return res.end(JSON.stringify({ id: "00000000-0000-4000-8000-0000000000b1", email: "anna@example.test" }));
        res.statusCode = 404;
        res.end("{}");
      });
    });
    await new Promise<void>((resolve) => server.listen(54399, "127.0.0.1", resolve));
  });
  test.afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test("send link → check your inbox with the masked address", async ({ page, context }) => {
    await installFakeSupabase(context, seed(), { coach_invite_preview: preview("coach_invites_athlete") }, [], { id: ANNA, email: "anna@example.test" });
    await page.goto(`/app/zaproszenie/${TOKEN}`);
    await page.getByLabel(/Adres e-mail z zaproszenia/).fill("anna@example.test");
    await page.getByLabel(/Rok urodzenia/).fill("1992");
    await page.getByRole("checkbox", { name: /16 lat/ }).check();
    await page.getByRole("button", { name: "Wyślij link" }).click();
    await expect(page.getByText("Sprawdź skrzynkę")).toBeVisible();
    await expect(page.getByText("Wysłaliśmy link na adres a***@e***.test.", { exact: false })).toBeVisible();

    const invite = seen.find((r) => r.path.startsWith("/auth/v1/invite"));
    expect(invite?.method).toBe("POST");
    const redirect = new URL(invite?.path ?? "", "http://x").searchParams.get("redirect_to") ?? "";
    expect(redirect).toMatch(new RegExp(`/auth/callback\\?next=%2Fapp%2Fzaproszenie%2F${TOKEN}$`));
    expect(JSON.stringify(invite?.body)).not.toMatch(/password|email_confirm/);
    expect(seen.some((r) => r.path.startsWith("/auth/v1/admin/users") || r.path.startsWith("/auth/v1/token"))).toBe(false);
    await noHorizontalScroll(page);
    await shot(page, "accept-check-inbox");
    if (SHOTS) {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.screenshot({ path: join(OUT, "accept-check-inbox--1280.png"), fullPage: true });
    }
  });
});

test("accept page, signed in without onboarding: /witaj first, then back to the invite", async ({ page, context }) => {
  const NEW = "00000000-0000-4000-8000-0000000000b2";
  const db = seed();
  db.profiles.push({ id: NEW, display_name: null, birth_year: null, age_confirmed_at: null, user_type: null, modules: null });
  db.legal_events = [];
  await installFakeSupabase(context, db, { coach_invite_preview: preview("coach_invites_athlete") }, [], { id: NEW, email: "nowy@example.test" });
  await signIn(context, NEW, "nowy@example.test", ["running"]);
  await page.goto(`/app/zaproszenie/${TOKEN}`);
  await expect(page).toHaveURL(new RegExp(`/witaj\\?dalej=${encodeURIComponent(`/app/zaproszenie/${TOKEN}`)}$`));
});

test("accept page, signed in as the athlete: scope from the coach's proposal and consent", async ({ page, context }) => {
  const calls: { name: string; body: unknown }[] = [];
  await installFakeSupabase(
    context,
    seed(),
    { coach_invite_preview: preview("coach_invites_athlete"), coach_invite_details: details("coach_invites_athlete", FULL), accept_invite_as_athlete: () => "l9" },
    calls,
    { id: ANNA, email: "anna@example.test" },
  );
  await signIn(context, ANNA, "anna@example.test", ["running", "strength"]);

  await page.goto(`/app/zaproszenie/${TOKEN}`);
  await expect(page.getByText("Co udostępniasz trenerowi")).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "accept-signed-in-athlete");

  await page.getByRole("checkbox", { name: "Dieta (podgląd)" }).uncheck();
  await page.getByRole("checkbox", { name: /Wyrażam zgodę/ }).check();
  await page.getByRole("button", { name: "Przyjmij zaproszenie" }).click();
  await expect.poll(() => calls.some((c) => c.name === "accept_invite_as_athlete")).toBe(true);
  const sent = calls.find((c) => c.name === "accept_invite_as_athlete")?.body as Record<string, unknown>;
  expect(sent.p_permissions).not.toContain("nutrition_read");
  expect(sent.p_permissions).toContain("activities");
});

test("accept page, signed in as the coach: read-only scope and coach terms", async ({ page, context }) => {
  await installFakeSupabase(
    context,
    seed(),
    { coach_invite_preview: preview("athlete_invites_coach"), coach_invite_details: details("athlete_invites_coach", FULL) },
    [],
    { id: COACH, email: "trener@example.test" },
  );
  await signIn(context, COACH, "trener@example.test", ["running", "strength", "coach"]);

  await page.goto(`/app/zaproszenie/${TOKEN}`);
  await expect(page.getByText("Anna Kowalska zaprasza Cię jako trenera.")).toBeVisible();
  await expect(page.getByText("Co zobaczysz")).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "accept-signed-in-coach");
});
