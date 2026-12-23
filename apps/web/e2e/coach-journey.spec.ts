import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { todayLocal } from "@wydolni/core/calendar";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { buildAthleteRows } from "./fixtures/coach-seed";
import { base, CONFIGURED, installFakeSupabase, signIn, stamp, type Db } from "./fixtures/fake-supabase";

// The first days of a coach and an athlete who work together, on one fake database and two browsers: what one side
// writes is announced to the other on "Dziś", opens where it belongs and stops being new once seen; either side can
// end the cooperation. Fake Supabase as in coach-hub.spec.ts (skips without that build).
// Screenshots (light, dark; 390 px and 1280 px) go to COACH_SHOTS_DIR when it is set.
const SHOTS_DIR = process.env.COACH_SHOTS_DIR ?? "";

const COACH = "00000000-0000-4000-8000-0000000000c0";
const ANNA = "00000000-0000-4000-8000-0000000000a1";
const FULL = ["activities", "plan_read", "plan_write", "zones_read", "races_read", "wellness_read", "strength_read", "strength_write", "nutrition_read"];

test.skip(!CONFIGURED, "needs the web build with the dummy Supabase URL (see fixtures/fake-supabase.ts)");

async function seed(today: string): Promise<Db> {
  return {
    ...(await buildAthleteRows(ANNA, today)),
    coach_links: [
      { ...base("l1"), coach_id: COACH, athlete_id: ANNA, status: "active", direction: "coach_invites_athlete", invited_email: "anna@example.test", permissions: FULL, accepted_at: stamp, expires_at: "2099-12-27T10:00:00.000Z", revoked_at: null },
    ],
    profiles: [
      { id: COACH, display_name: "Marek Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "runner", modules: ["running"] },
      { id: ANNA, display_name: "Anna Kowalska", birth_year: 1992, age_confirmed_at: stamp, user_type: "runner", modules: ["running"] },
    ],
    legal_events: [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()].map((d, i) => ({
      ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256,
    })),
    comments: [],
  };
}

async function open(browser: Browser, db: Db, who: string): Promise<Page> {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:3100", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await installFakeSupabase(context, db, [], who);
  await signIn(context, who, ["running"]);
  return context.newPage();
}

async function shot(page: Page, name: string): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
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

const card = (page: Page, title: string) => page.getByRole("heading", { name: title, exact: true }).locator("xpath=ancestor::*[.//ul][1]");

test("each side learns on “Dziś” that the other one wrote something, and it stops being new once opened", async ({ browser }) => {
  test.setTimeout(150_000);
  const today = todayLocal();
  const db = await seed(today);
  // Nothing written by the coach yet: no card for the athlete.
  const athlete = await open(browser, db, ANNA);
  await athlete.goto("/app");
  await expect(athlete.getByRole("link", { name: /Plan/ }).first()).toBeVisible();
  await expect(athlete.getByRole("heading", { name: "Od trenera" })).toHaveCount(0);

  // The coach adds one session with their own words.
  const coach = await open(browser, db, COACH);
  await coach.goto(`/app/trener/podopieczni/${ANNA}?sekcja=plan`);
  await coach.getByRole("button", { name: /^Dodaj trening:/ }).last().click();
  const form = coach.getByRole("form", { name: "Dodaj trening" });
  const day = await form.getByLabel("Dzień").inputValue();
  expect(day > today).toBe(true);
  await form.getByLabel("Kilometry").fill("9");
  await form.getByLabel("Opis treningu (opcjonalnie)").fill("5×1 km po 4:20, przerwa 2 min. Film: https://example.com/technika");
  await form.getByRole("button", { name: "Zapisz i zamknij" }).click();
  await expect(coach.getByText(/^Dodano do planu:/).last()).toBeVisible();

  await athlete.goto("/app");
  const fromCoach = card(athlete, "Od trenera");
  await expect(fromCoach.getByRole("link")).toHaveText([/^Zmiana w planie: /]);
  await shot(athlete, "40-athlete-today-plan-news");
  await fromCoach.getByRole("link").click();
  await expect(athlete).toHaveURL(/\/app\/plan$/);
  await expect(athlete.getByRole("heading", { name: "Plan", exact: true }).first()).toBeVisible();
  await expect.poll(() => athlete.evaluate(() => window.localStorage.getItem("wydolni:activityCommentsSeen") ?? "")).toContain("plan:");
  await athlete.goto("/app");
  await expect(athlete.getByRole("link", { name: /Plan/ }).first()).toBeVisible();
  await expect(athlete.getByRole("heading", { name: "Od trenera" })).toHaveCount(0);

  // The athlete asks about the last run; the coach finds it from the first screen and answers.
  const newest = [...db.activities!].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0]!;
  await athlete.goto(`/app/dziennik/${newest.id}`);
  await athlete.getByLabel("Twój komentarz").fill("Czy to tempo było dobre?");
  await athlete.getByRole("button", { name: "Wyślij" }).click();
  await expect(athlete.getByText("Czy to tempo było dobre?")).toBeVisible();

  await coach.goto("/app");
  const athletes = card(coach, "Nowe u podopiecznych");
  await expect(athletes.getByRole("link", { name: "Anna Kowalska: 1 nowy komentarz" })).toBeVisible();
  await shot(coach, "41-coach-today-news");
  await coach.goto("/app/trener/podopieczni");
  await expect(coach.getByRole("list", { name: "Lista podopiecznych" }).getByText("1 nowy komentarz")).toBeVisible();
  await shot(coach, "42-coach-list-news");
  await coach.getByRole("link", { name: "Otwórz: Anna Kowalska" }).click();
  await coach.getByRole("link", { name: /1 nowy komentarz/ }).click();
  await coach.getByLabel("Twój komentarz").fill("Tak, następnym razem spokojniejszy początek.");
  await coach.getByRole("button", { name: "Wyślij" }).click();
  await expect(coach.getByText("Tak, następnym razem spokojniejszy początek.")).toBeVisible();
  await coach.goto("/app");
  await expect(coach.getByRole("heading", { name: /^(Dzień dobry|Cześć|Dobry wieczór)/ })).toBeVisible();
  await expect(coach.getByText("Nic nowego.")).toBeVisible();

  // The answer waits on the athlete's first screen and in the journal.
  await athlete.goto("/app");
  await expect(fromCoach.getByRole("link")).toHaveText([/^1 nowy komentarz: /]);
  await shot(athlete, "43-athlete-today-comment");
  await athlete.goto("/app/dziennik");
  await expect(athlete.getByText("1 nowy komentarz")).toBeVisible();
  await shot(athlete, "44-athlete-journal-comment");
  await athlete.getByRole("link", { name: /1 nowy komentarz/ }).click();
  await expect(athlete.getByText("Tak, następnym razem spokojniejszy początek.")).toBeVisible();
  await athlete.goto("/app");
  await expect(athlete.getByRole("link", { name: /Plan/ }).first()).toBeVisible();
  await expect(athlete.getByRole("heading", { name: "Od trenera" })).toHaveCount(0);
  await athlete.context().close();
  await coach.context().close();
});

test("either side ends the cooperation, after a question", async ({ browser }) => {
  test.setTimeout(90_000);
  const db = await seed(todayLocal());
  const link = db.coach_links![0]!;
  const coach = await open(browser, db, COACH);
  await coach.goto(`/app/trener/podopieczni/${ANNA}`);
  await coach.getByRole("button", { name: "Zakończ współpracę" }).click();
  const dialog = coach.getByRole("dialog");
  await shot(coach, "45-coach-end");
  await dialog.getByRole("button", { name: "Anuluj" }).click();
  expect(link.status).toBe("active");
  await coach.getByRole("button", { name: "Zakończ współpracę" }).click();
  await dialog.getByRole("button", { name: "Zakończ współpracę" }).click();
  await expect(coach).toHaveURL(/\/app\/trener\/podopieczni$/);
  await expect(coach.getByText("Podopieczny pojawi się tutaj, gdy przyjmie Twoje zaproszenie", { exact: false })).toBeVisible();
  expect(link.status).toBe("revoked");
  await coach.goto(`/app/trener/podopieczni/${ANNA}?sekcja=plan`);
  await expect(coach.getByText("Brak dostępu do danych tego sportowca.", { exact: false })).toBeVisible();

  Object.assign(link, { status: "active", revoked_at: null });
  const athlete = await open(browser, db, ANNA);
  await athlete.goto("/app/ustawienia");
  const settings = athlete.locator('[aria-labelledby="settings-coach"]');
  await expect(settings.getByText("Marek Trener")).toBeVisible();
  await settings.getByRole("button", { name: /Cofnij dostęp/ }).click();
  await shot(athlete, "46-athlete-end");
  await athlete.getByRole("dialog").getByRole("button", { name: /Cofnij dostęp/ }).click();
  await expect.poll(() => link.status).toBe("revoked");
  await coach.context().close();
  await athlete.context().close();
});
