import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { buildAthleteRows } from "./fixtures/coach-seed";
import { base, CONFIGURED, installFakeSupabase, signIn, stamp, type Db, type Write } from "./fixtures/fake-supabase";

// Coaching an athlete (owner decision 21.12.2026, full scope incl. nutrition after consent): a coach WITHOUT the coach
// module (only an active link) finds "Podopieczni" in the menu, opens the athlete's hub (activities, analysis, plan
// with a coach note, health, nutrition, strength), comments on an activity with a link; the athlete sees the note on
// the plan and the comment under the activity. Fake Supabase as in strength-coach.spec.ts (skips without that build).
// Screenshots (light, dark; 390 px and 1280 px) go to COACH_SHOTS_DIR when it is set.
const SHOTS_DIR = process.env.COACH_SHOTS_DIR ?? "";

const COACH = "00000000-0000-4000-8000-0000000000c0";
const ANNA = "00000000-0000-4000-8000-0000000000a1";
const BARTEK = "00000000-0000-4000-8000-0000000000a2";

test.skip(!CONFIGURED, "needs the web build with the dummy Supabase URL (see fixtures/fake-supabase.ts)");
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const FULL = ["activities", "plan_read", "plan_write", "zones_read", "races_read", "wellness_read", "strength_read", "strength_write", "nutrition_read"];

async function seed(today: string): Promise<Db> {
  const anna = await buildAthleteRows(ANNA, today);
  const newest = [...(anna.activities ?? [])].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0]!;
  return {
    ...anna,
    coach_links: [
      { ...base("l1"), coach_id: COACH, athlete_id: ANNA, status: "active", permissions: FULL },
      { ...base("l2"), coach_id: COACH, athlete_id: BARTEK, status: "active", permissions: ["activities", "plan_read"] },
    ],
    profiles: [
      { id: COACH, display_name: "Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "runner", modules: ["running"] },
      { id: ANNA, display_name: "Anna Kowalska", birth_year: 1992, height_cm: 168, age_confirmed_at: stamp, user_type: "both", modules: ["running", "nutrition"] },
      { id: BARTEK, display_name: "Bartek Nowak" },
    ],
    legal_events: [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()].map((d, i) => ({
      ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256,
    })),
    consents: ["health_data", "nutrition_data"].map((purpose, i) => ({ ...base(`c${i}`), user_id: ANNA, purpose, granted: true, document_version: "1", text_hash: "x", channel: "web" })),
    comments: [
      { ...base("m1"), created_at: `${addDays(today, -1)}T18:00:00.000Z`, author_id: ANNA, activity_id: newest.id, post_id: null, parent_id: null, body: "Czy to tempo było OK? Na końcu łydka.", status: "visible", edited_at: null },
    ],
  };
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS_DIR) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(350);
      await page.screenshot({ path: join(SHOTS_DIR, `${name}--${width}${scheme === "dark" ? "-dark" : ""}.png`), fullPage: true });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light" });
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function openAsAthlete(browser: Browser, db: Db): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:3100", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await installFakeSupabase(context, db, [], ANNA);
  await signIn(context, ANNA, ["running", "nutrition"]);
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

test("coach: menu → athletes → hub sections → note on the plan → comment; the athlete sees both", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  const today = todayLocal();
  const db = await seed(today);
  const writes: Write[] = [];
  await installFakeSupabase(context, db, writes, COACH);
  // No coach module: the menu entry comes from the active link alone.
  await signIn(context, COACH, ["running"]);

  // "Więcej" on the phone lists "Podopieczni" (not the owner-only AI cards).
  await page.goto("/app/wiecej");
  const athletesEntry = page.getByRole("link", { name: /Podopieczni/ });
  await expect(athletesEntry.first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Karty podopiecznych/ })).toHaveCount(0);
  await athletesEntry.first().click();
  await expect(page).toHaveURL(/\/app\/trener\/podopieczni$/);

  // List: every active link with what it shares.
  const list = page.getByRole("list", { name: "Lista podopiecznych" });
  const anna = list.getByRole("listitem").filter({ hasText: "Anna Kowalska" });
  for (const area of ["Treningi", "Plan", "Zdrowie", "Dieta", "Siłownia"]) await expect(anna.getByText(area, { exact: true })).toBeVisible();
  const bartek = list.getByRole("listitem").filter({ hasText: "Bartek Nowak" });
  await expect(bartek.getByText("Treningi", { exact: true })).toBeVisible();
  await expect(bartek.getByText("Zdrowie", { exact: true })).toHaveCount(0);
  await noHorizontalScroll(page);
  await shot(page, "01-athletes-list");

  // Hub → Treningi (newest first, with the athlete's new comment counted).
  await page.getByRole("link", { name: "Otwórz: Anna Kowalska" }).click();
  const nav = page.getByRole("navigation", { name: "Sekcje podopiecznego" });
  await expect(nav.getByRole("link")).toHaveCount(7);
  await expect(page.getByRole("heading", { name: "Treningi" })).toBeVisible();
  await expect(page.getByText("1 nowy komentarz")).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "02-hub-activities");

  // Activity detail read-only + thread.
  await page.getByRole("link", { name: /Tempo nad rzeką/ }).first().click();
  await expect(page.getByRole("heading", { name: "Rozmowa z podopiecznym" })).toBeVisible();
  await expect(page.getByText("Czy to tempo było OK? Na końcu łydka.")).toBeVisible();
  await expect(page.getByText("Nowy", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Ostatnie 2 km ciężko, lekki ból łydki.")).toBeVisible();
  // No editing or deleting the athlete's activity.
  await expect(page.getByRole("button", { name: "Usuń trening" })).toHaveCount(0);
  await expect(page.getByLabel("Notatka", { exact: true })).toHaveCount(0);
  await page.getByLabel("Twój komentarz").fill("Tempo dobre. Rozciąganie łydki: https://youtu.be/abc123.");
  await page.getByRole("button", { name: "Wyślij" }).click();
  const link = page.getByRole("link", { name: /https:\/\/youtu\.be\/abc123/ });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
  await expect(link).toHaveAttribute("href", "https://youtu.be/abc123");
  const commentWrite = writes.find((w) => w.table === "comments" && w.method === "POST");
  expect(Object.keys(commentWrite?.body as object).sort()).toEqual(["activity_id", "author_id", "body"]);
  expect((commentWrite?.body as { author_id: string }).author_id).toBe(COACH);
  await noHorizontalScroll(page);
  await shot(page, "03-activity-thread");

  // Analizy
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=analizy`);
  await expect(page.getByRole("heading", { name: "Regularność" })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "04-hub-analysis");

  // Plan: the coach writes a note on today's day; only coach_note is sent.
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=plan`);
  await expect(page.getByText("Nogi ciężkie po pracy, skróciłam o 2 km.")).toBeVisible();
  const todayRow = db.plan_days!.find((d) => d.day === today) ?? db.plan_days!.find((d) => String(d.day) > today)!;
  const noteField = page.getByLabel("Twoja notatka do dnia").nth(db.plan_days!.filter((d) => String(d.day) >= addDays(today, -7) && String(d.day) < String(todayRow.day)).length);
  await noteField.fill("Pierwsze 3 km spokojnie, potem tempo progowe. Łydka — jeśli boli, skróć.");
  await noteField.locator("xpath=ancestor::form").getByRole("button", { name: "Zapisz notatkę" }).click();
  await expect(page.getByText("Notatka zapisana.")).toBeVisible();
  const planWrite = writes.find((w) => w.table === "plan_days");
  expect(Object.keys(planWrite?.body as object)).toEqual(["coach_note"]);
  expect(db.plan_days!.find((d) => d.id === todayRow.id)?.coach_note).toBe("Pierwsze 3 km spokojnie, potem tempo progowe. Łydka — jeśli boli, skróć.");
  await noHorizontalScroll(page);
  await shot(page, "05-hub-plan");

  // Zdrowie, Dieta, Siłownia
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=zdrowie`);
  await expect(page.getByRole("heading", { name: "Zdrowie" })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Waga:/ })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "06-hub-health");

  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=dieta`);
  await expect(page.getByRole("heading", { name: "Dieta" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Ten tydzień" })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "07-hub-nutrition");

  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=silownia`);
  await expect(page.getByRole("link", { name: "Otwórz wykonanie" })).toHaveAttribute("href", `/app/trener/podopieczni/${ANNA}/silownia`);
  await expect(page.getByRole("link", { name: "Układaj plan" })).toBeVisible();
  await shot(page, "08-hub-strength");

  // A link without health or nutrition: those sections are not offered, and a forced address falls back.
  await page.goto(`/app/trener/podopieczni/${BARTEK}?sekcja=zdrowie`);
  await expect(nav.getByRole("link")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Treningi" })).toBeVisible();

  // The athlete: coach note on the plan day ("Od trenera") and the coach's comment under the activity.
  const athlete = await openAsAthlete(browser, db);
  await athlete.page.goto("/app/plan");
  await expect(athlete.page.getByText("Od trenera:").first()).toBeVisible();
  await expect(athlete.page.getByText("Pierwsze 3 km spokojnie, potem tempo progowe.", { exact: false }).first()).toBeVisible();
  await noHorizontalScroll(athlete.page);
  await shot(athlete.page, "09-athlete-plan-coach-note");
  const newest = [...db.activities!].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0]!;
  await athlete.page.goto(`/app/dziennik/${newest.id}`);
  await expect(athlete.page.getByRole("heading", { name: "Rozmowa z trenerem" })).toBeVisible();
  await expect(athlete.page.getByText("Trener", { exact: true })).toBeVisible();
  await expect(athlete.page.getByText("Nowy", { exact: true })).toHaveCount(1);
  await noHorizontalScroll(athlete.page);
  await shot(athlete.page, "10-athlete-activity-thread");
  await athlete.page.goto("/app");
  await shot(athlete.page, "11-athlete-today");
  await athlete.close();
});
