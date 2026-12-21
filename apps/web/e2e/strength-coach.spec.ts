import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { expect, test, type Browser, type BrowserContext, type Page, type Route } from "@playwright/test";

// Coach stages 4–5 (#2084, #2090): list of linked athletes → execution view → reply → plan editor scoped to an athlete.
// There is no Supabase here: the page talks to a tiny in-memory PostgREST stand-in (Playwright routes on a dummy
// project URL) and a fake session cookie. It only runs when the web app was built with
//   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=e2e NEXT_PUBLIC_LOCAL_MODE=true
// (the default CI build has no Supabase, so the spec skips itself there). RLS itself is covered by pgTAP, not here.
// Screenshots (light, dark, 390 px) go to test-results/strength-coach/ when STRENGTH_SHOTS=1.
const SUPABASE = "http://127.0.0.1:54399";
const CONFIGURED = process.env.NEXT_PUBLIC_SUPABASE_URL === SUPABASE;
const OUT = join(process.cwd(), "test-results", "strength-coach");
const SHOTS = process.env.STRENGTH_SHOTS === "1";

const COACH = "00000000-0000-4000-8000-0000000000c0";
const ANNA = "00000000-0000-4000-8000-0000000000a1";
const BARTEK = "00000000-0000-4000-8000-0000000000a2";

test.skip(!CONFIGURED, "needs the web build with the dummy Supabase URL (see the header of this file)");
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

type Row = Record<string, unknown> & { id: string };
type Db = Record<string, Row[]>;

const stamp = "2026-12-14T10:00:00.000Z";
const base = (id: string) => ({ id, created_at: stamp, updated_at: stamp });

function seed(): Db {
  return {
    coach_links: [
      { ...base("l1"), coach_id: COACH, athlete_id: ANNA, status: "active", permissions: ["strength_read", "strength_write"] },
      { ...base("l2"), coach_id: COACH, athlete_id: BARTEK, status: "active", permissions: ["strength_read"] },
    ],
    profiles: [
      { id: COACH, display_name: "Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "runner", modules: ["running", "strength", "coach"] },
      { id: ANNA, display_name: "Anna Kowalska", birth_year: 1992, age_confirmed_at: stamp, user_type: "runner", modules: ["running", "strength"] },
      { id: BARTEK, display_name: "Bartek Nowak" },
    ],
    legal_events: [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()].map((d, i) => ({
      ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256,
    })),
    strength_programs: [
      { ...base("p1"), athlete_id: ANNA, author_id: COACH, title: "Siła zimą", starts_on: "2026-12-14", weeks: 4, status: "active", notes: "" },
      { ...base("p2"), athlete_id: BARTEK, author_id: COACH, title: "Plan Bartka", starts_on: null, weeks: 4, status: "active", notes: "" },
    ],
    strength_sessions: [
      { ...base("s1"), athlete_id: ANNA, program_id: "p1", week: 1, label: "A", position: 1, planned_on: null },
      { ...base("s2"), athlete_id: ANNA, program_id: "p1", week: 1, label: "B", position: 2, planned_on: null },
      { ...base("s3"), athlete_id: BARTEK, program_id: "p2", week: 1, label: "A", position: 1, planned_on: null },
    ],
    strength_prescriptions: [
      { ...base("x1"), athlete_id: ANNA, session_id: "s1", position: 1, exercise: "Przysiad ze sztangą", catalog_key: null, reps_text: "8+8", sets: 3, rir: "rir2", tempo: "2011", rest_text: "(30s)150s", load_text: "60 kg", coach_comment: "Plecy napięte", video_url: "https://example.com/przysiad", optional: false },
      { ...base("x2"), athlete_id: ANNA, session_id: "s1", position: 2, exercise: "Wiosłowanie", catalog_key: null, reps_text: "10", sets: 3, rir: "rir2", tempo: "", rest_text: "90s", load_text: "", coach_comment: "", video_url: "", optional: false },
      { ...base("x3"), athlete_id: ANNA, session_id: "s2", position: 1, exercise: "Hip thrust", catalog_key: null, reps_text: "8", sets: 2, rir: "", tempo: "", rest_text: "", load_text: "", coach_comment: "", video_url: "", optional: true },
      { ...base("x4"), athlete_id: BARTEK, session_id: "s3", position: 1, exercise: "Martwy ciąg", catalog_key: null, reps_text: "5", sets: 3, rir: "", tempo: "", rest_text: "", load_text: "", coach_comment: "", video_url: "", optional: false },
    ],
    strength_exercise_logs: [
      { ...base("g1"), athlete_id: ANNA, prescription_id: "x1", status: "done", substitute: "", athlete_note: "Lewe kolano trochę boli przy zejściu.", coach_reply: "", logged_at: stamp },
      { ...base("g2"), athlete_id: ANNA, prescription_id: "x2", status: "skipped", substitute: "", athlete_note: "Brak wolnej ławki.", coach_reply: "", logged_at: stamp },
    ],
    strength_set_logs: [
      { ...base("t1"), athlete_id: ANNA, exercise_log_id: "g1", set_no: 1, side: null, reps_done: 8, distance_m: null, load_kg: 60, rir: 2, done: true },
      { ...base("t2"), athlete_id: ANNA, exercise_log_id: "g1", set_no: 2, side: null, reps_done: 8, distance_m: null, load_kg: 60, rir: 2, done: true },
    ],
  };
}

function matches(row: Row, key: string, expr: string): boolean {
  const [op, ...rest] = expr.split(".");
  const arg = rest.join(".");
  const value = row[key];
  if (op === "eq") return String(value) === arg;
  if (op === "in") return arg.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, "")).includes(String(value));
  if (op === "ov") {
    const wanted = arg.replace(/^\{|\}$/g, "").split(",");
    return Array.isArray(value) && value.some((v) => wanted.includes(String(v)));
  }
  return true;
}

/** In-memory stand-in for the few PostgREST calls the coach screens make (eq / in / ov filters, insert, update, delete). */
async function installFakeSupabase(context: BrowserContext, db: Db, writes: { method: string; table: string; body: unknown }[], userId = COACH) {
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
    const rows = (db[table] ??= []);
    const filters = [...url.searchParams.entries()].filter(([k]) => !["select", "order", "limit", "offset", "columns"].includes(k));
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
      const made = (Array.isArray(body) ? body : [body ?? {}]).map((r) => ({ ...base(`n${++counter}`), ...r }) as Row);
      rows.push(...made);
      return wantsObject ? respond(made) : json(201, made);
    }
    if (req.method() === "PATCH") {
      const hit = selected();
      for (const r of hit) Object.assign(r, body, { updated_at: new Date().toISOString() });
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

async function signIn(context: BrowserContext, userId = COACH, modules = ["running", "strength", "coach"]) {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: "none", typ: "JWT" })}.${b64({ sub: userId, aud: "authenticated", role: "authenticated", exp })}.sig`;
  const session = { access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: exp, user: { id: userId, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: stamp } };
  await context.addCookies([{ name: "sb-127-auth-token", value: `base64-${b64(session)}`, url: "http://127.0.0.1:3100" }]);
  await context.addInitScript((m) => window.localStorage.setItem("wydolni:modules", JSON.stringify(m)), modules);
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(OUT, `${name}--390${scheme === "dark" ? "-dark" : ""}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

/** A second browser signed in as the athlete, on the same fake database (two accounts, one Supabase). */
async function openAsAthlete(browser: Browser, db: Db): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:3100", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await installFakeSupabase(context, db, [], ANNA);
  await signIn(context, ANNA, ["running", "strength"]);
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test("coach: list → athlete execution → reply → athlete sees it as new → scoped plan editor", async ({ page, context, browser }) => {
  const db = seed();
  const writes: { method: string; table: string; body: unknown }[] = [];
  await installFakeSupabase(context, db, writes);
  await signIn(context);

  // List
  await page.goto("/app/trener/podopieczni");
  const list = page.getByRole("list", { name: "Lista podopiecznych" });
  await expect(list.getByText("Anna Kowalska")).toBeVisible();
  await expect(list.getByText("Bartek Nowak")).toBeVisible();
  await expect(list.getByText("Możesz układać plan")).toHaveCount(1);
  await expect(list.getByText("Podgląd i odpowiedzi")).toHaveCount(1);
  // Read-only athlete has no "Układaj plan" link; the writable one does.
  await expect(list.getByRole("link", { name: "Układaj plan" })).toHaveCount(1);
  // #2091: Anna's note and skip reason wait for a reply and were not opened yet; Bartek has nothing new.
  await expect(list.getByRole("listitem").filter({ hasText: "Anna Kowalska" }).getByText("2 nowe notatki do odpowiedzi")).toBeVisible();
  await expect(list.getByRole("listitem").filter({ hasText: "Bartek Nowak" }).getByText(/nowe notatki|nowa notatka/)).toHaveCount(0);
  // Every action on an athlete row is a ≥ 44 px target (#2092).
  for (const link of await list.getByRole("link").all()) expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await noHorizontalScroll(page);
  await shot(page, "athletes-list");

  // Execution view of the writable athlete
  await page.getByRole("link", { name: "Otwórz wykonanie" }).first().click();
  await expect(page.getByText("Lewe kolano trochę boli przy zejściu.")).toBeVisible();
  await expect(page.getByText("Brak wolnej ławki.")).toBeVisible();
  await expect(page.getByText("Przysiad ze sztangą")).toBeVisible();
  // Both notes were new when the coach opened the week: each gets the "Nowa" marker while the view is open.
  await expect(page.getByText("Nowa", { exact: true })).toHaveCount(2);
  await noHorizontalScroll(page);
  await shot(page, "execution");

  // Reply field is at least 44 px tall; the save button has the 44 px coarse-pointer rule
  const replyBox = page.getByLabel("Twoja odpowiedź").first();
  const box = await replyBox.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  const saveBtn = page.getByRole("button", { name: "Zapisz odpowiedź" }).first();
  // Buttons carry the design-system coarse-pointer rule (44 px on phones); emulation here does not switch the media query.
  await expect(saveBtn).toHaveClass(/pointer-coarse:min-h-11/);

  // Reply → only `coach_reply` is written to the logs table
  await replyBox.fill("Zmniejsz zejście do równoległej, ciężar bez zmian.");
  await saveBtn.click();
  await expect(page.getByText("Odpowiedź zapisana.")).toBeVisible();
  await expect(page.getByText("Nowa", { exact: true })).toHaveCount(1); // replied → no longer new
  const logWrites = writes.filter((w) => w.table === "strength_exercise_logs");
  expect(logWrites).toHaveLength(1);
  expect(Object.keys(logWrites[0]!.body as object)).toEqual(["coach_reply"]);
  expect(db["strength_exercise_logs"]!.find((r) => r.id === "g1")?.coach_reply).toBe("Zmniejsz zejście do równoległej, ciężar bez zmian.");
  await shot(page, "execution-replied");

  // #2092: the athlete (own browser, same data) sees the coach's reply on the exercise card marked "Nowa";
  // after the session was open once, the marker is gone on the next visit.
  const reply = "Zmniejsz zejście do równoległej, ciężar bez zmian.";
  const athlete = await openAsAthlete(browser, db);
  await athlete.page.goto("/app/silownia");
  // Session B (nothing logged) opens first; the chip of session A says there is a new reply.
  const sessionA = athlete.page.getByRole("button", { name: "Tydz. 1 · Trening A · nowe od trenera: 1" });
  await expect(sessionA).toBeVisible();
  await noHorizontalScroll(athlete.page);
  await shot(athlete.page, "athlete-reply-chip");
  await sessionA.click();
  await expect(athlete.page.getByText(reply)).toBeVisible();
  await expect(athlete.page.getByText("Nowa", { exact: true })).toHaveCount(1);
  await noHorizontalScroll(athlete.page);
  await shot(athlete.page, "athlete-reply-new");
  await athlete.page.reload();
  await athlete.page.getByRole("button", { name: "Tydz. 1 · Trening A" }).click();
  await expect(athlete.page.getByText(reply)).toBeVisible();
  await expect(athlete.page.getByText("Nowa", { exact: true })).toHaveCount(0);
  await athlete.close();

  // Back on the list the opened notes are no longer new (seen on this device); the badge is gone.
  await page.goto("/app/trener/podopieczni");
  await expect(list.getByText("Anna Kowalska")).toBeVisible();
  await expect(list.getByText(/nowe notatki|nowa notatka/)).toHaveCount(0);
  await page.goto(`/app/trener/podopieczni/${ANNA}`);
  await expect(page.getByText("Brak wolnej ławki.")).toBeVisible();
  await expect(page.getByText("Nowa", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Czeka na odpowiedź")).toHaveCount(1); // still waiting, just not new

  // Scoped editor: coach edits the athlete's prescription, the change lands in the athlete's rows
  await page.getByRole("link", { name: "Wróć do edytora" }).click();
  await expect(page).toHaveURL(new RegExp(`/app/trener/podopieczni/${ANNA}/plan`));
  const row = page.getByRole("listitem").filter({ hasText: "Wiosłowanie" }).first();
  const reps = page.locator('input[data-field="repsText"]').nth(1);
  await expect(reps).toBeVisible();
  await reps.fill("12");
  await reps.blur();
  await expect.poll(() => db["strength_prescriptions"]!.find((r) => r.id === "x2")?.reps_text).toBe("12");
  expect(db["strength_prescriptions"]!.find((r) => r.id === "x4")?.reps_text).toBe("5"); // another athlete untouched
  void row;
  await noHorizontalScroll(page);
  await shot(page, "scoped-editor");
  // An unreadable RIR keeps the text and shows a full-width warning (not a one-word-per-line column)
  const rir = page.locator('input[data-field="rir"]').first();
  await rir.fill("blisko porażki");
  await rir.blur();
  const warn = page.getByRole("status").filter({ hasText: "Nie rozumiem zapisu" }).first();
  await expect(warn).toBeVisible();
  expect((await warn.boundingBox())?.width ?? 0).toBeGreaterThan(250);
  await shot(page, "scoped-editor-unreadable");

  // Read-only link: no editor, a hint instead
  await page.goto(`/app/trener/podopieczni/${BARTEK}/plan`);
  await expect(page.getByText("Masz tylko podgląd tego planu.")).toBeVisible();
  await expect(page.locator('input[data-field="repsText"]')).toHaveCount(0);

  // Unlinked athlete: RLS returns no rows, so the coach sees the empty state (no exception, nothing of another athlete)
  await page.goto("/app/trener/podopieczni/00000000-0000-4000-8000-0000000000ff");
  await expect(page.getByRole("heading", { name: "Nie ma jeszcze planu do pokazania" })).toBeVisible();
  await expect(page.getByText("Przysiad ze sztangą")).toHaveCount(0);
});
