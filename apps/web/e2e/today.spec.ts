import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { base, CONFIGURED, installFakeSupabase, signIn, stamp } from "./fixtures/fake-supabase";
import { openTodayAs, TODAY_PEOPLE, type Moment, type TodayPerson } from "./fixtures/today-seed";

// Today answers "what do I do today?" (#2316, #2315). Invented users at 6 a.m. and 9 p.m. in local mode.
// Captures for a review: TODAY_SHOTS=<dir> pnpm --filter @wydolni/web exec playwright test today.spec
const OUT = process.env.TODAY_SHOTS ?? "";

/** Expected primary button for each user; null = the day is complete, no primary button. */
const PRIMARY: Record<TodayPerson, Record<Moment, string | null>> = {
  new: { morning: "Wczytaj historię", evening: "Wczytaj historię" },
  coached: { morning: "Zapisz śniadanie", evening: "Dodaj posiłek" },
  tired: { morning: "Zmień dzisiejszy trening", evening: "Dodaj posiłek" },
  "no-plan": { morning: "Dodaj trening", evening: null },
  food: { morning: "Zapisz śniadanie", evening: "Dodaj posiłek" },
  strength: { morning: "Otwórz trening", evening: null },
  "two-runs": { morning: "Zmień dzisiejszy trening", evening: "Zmień dzisiejszy trening" },
  "run-strength": { morning: "Otwórz trening", evening: null },
};

/** Visible buttons and links painted with the accent colour. */
const primaries = (page: Page) =>
  page
    .locator("#main, main")
    .first()
    .locator("a.bg-accent:visible, button.bg-accent:visible")
    .allInnerTexts();

for (const person of TODAY_PEOPLE)
  for (const moment of ["morning", "evening"] as const)
    test(`${person}, ${moment}: one primary action near the top`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await openTodayAs(page, person, moment);
      await page.goto("/app");
      const expected = PRIMARY[person][moment];
      if (expected) await expect(page.getByRole("link", { name: expected }).or(page.getByRole("button", { name: expected })).first()).toBeVisible({ timeout: 20_000 });
      else await expect(page.getByRole("button", { name: "Odśwież" })).toBeVisible({ timeout: 20_000 });
      await expect(page.locator("h1")).toHaveCount(1);
      expect((await primaries(page)).map((s) => s.trim())).toEqual(expected ? [expected] : []);
      // The first card starts right under the greeting and there is no sideways scroll.
      const top = await page.locator("main .rounded-card").first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
      expect(top).toBeLessThan(200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });

test("a long link in the run note stays inside the card (#2442)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openTodayAs(page, "coached", "evening");
  await page.goto("/app");
  const note = `https://example.com/${"a".repeat(90)}`;
  await page.getByLabel("Jak poszło?").first().fill(note, { timeout: 20_000 });
  await page.getByRole("button", { name: "Zapisz notatkę" }).first().click();
  const saved = page.getByText(note);
  await expect(saved).toBeVisible();
  const right = await saved.evaluate((el) => el.getBoundingClientRect().right - el.closest(".rounded-card")!.getBoundingClientRect().right);
  expect(right).toBeLessThanOrEqual(0);
});

test("a food diary without today's breakfast is not a new account", async ({ page }) => {
  await openTodayAs(page, "food", "morning");
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Jedzenie na dziś" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Pierwsze kroki" })).toHaveCount(0);
});

test("first steps can be hidden and stay hidden after a reload", async ({ page }) => {
  await openTodayAs(page, "new", "morning");
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Pierwsze kroki" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Nie pokazuj więcej" }).click();
  await expect(page.getByRole("heading", { name: "Dziś", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Dziś", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Pierwsze kroki")).toHaveCount(0);
});

test("rest advice: no short run, no push, a word to the coach", async ({ page }) => {
  await openTodayAs(page, "tired", "morning");
  await page.goto("/app");
  await expect(page.getByTestId("readiness-advice")).toContainText("daj trenerowi znać", { timeout: 20_000 });
  await page.getByTestId("today-actions").locator("summary").first().click();
  await expect(page.getByTestId("today-actions").getByRole("button", { name: "Zrobione" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Nie chce mi się" })).toHaveCount(0);
});

const COACH = "00000000-0000-4000-8000-0000000000c0";
/** A signed-in coach with one athlete and nothing of their own in the panel. */
async function openAsCoach(context: BrowserContext): Promise<void> {
  const documents = [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()];
  const db = {
    coach_links: [{ ...base("l1"), coach_id: COACH, athlete_id: "00000000-0000-4000-8000-0000000000a1", status: "active", permissions: ["activities", "plan_read"] }],
    profiles: [{ id: COACH, display_name: "Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "runner", modules: ["running"] }],
    legal_events: documents.map((d, i) => ({ ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256 })),
  };
  await installFakeSupabase(context, db, [], COACH);
  await signIn(context, COACH, ["running"]);
}

test("a coach without a plan of their own does not start with the first steps", async ({ page, context }) => {
  test.skip(!CONFIGURED, "needs the web build with the dummy Supabase URL (see fixtures/fake-supabase.ts)");
  await openAsCoach(context);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Dziś", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText("Nowe u podopiecznych");
  await expect(page.getByText("Pierwsze kroki")).toBeVisible();
  await expect(page.getByRole("button", { name: "Nie pokazuj więcej" })).toBeHidden();
  expect((await primaries(page)).length).toBeLessThanOrEqual(1);
});

const VARIANTS = [
  { id: "390", width: 390, height: 844, scheme: "light" as const, open: false },
  { id: "390-open", width: 390, height: 844, scheme: "light" as const, open: true },
  { id: "desktop", width: 1280, height: 800, scheme: "light" as const, open: false },
  { id: "390-dark", width: 390, height: 844, scheme: "dark" as const, open: false },
  { id: "desktop-dark", width: 1280, height: 800, scheme: "dark" as const, open: false },
];
test.describe("captures", () => {
  test.skip(!OUT, "set TODAY_SHOTS=<dir>");
  for (const person of TODAY_PEOPLE)
    for (const moment of ["morning", "evening"] as const)
      test(`${person} ${moment}`, async ({ browser }) => {
        test.setTimeout(120_000);
        mkdirSync(OUT, { recursive: true });
        for (const v of VARIANTS) {
          const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, colorScheme: v.scheme });
          const page = await ctx.newPage();
          await openTodayAs(page, person, moment);
          await page.goto("/app", { waitUntil: "networkidle" });
          await page.waitForTimeout(700);
          if (v.open) await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>("main details").forEach((d) => (d.open = true)));
          if (v.open) await page.waitForTimeout(400);
          await page.screenshot({ path: join(OUT, `${person}-${moment}-${v.id}.png`), fullPage: true });
          await ctx.close();
        }
      });

  test("coach without a plan", async ({ browser, baseURL }) => {
    test.skip(!CONFIGURED, "needs the web build with the dummy Supabase URL");
    test.setTimeout(120_000);
    mkdirSync(OUT, { recursive: true });
    for (const v of VARIANTS) {
      const ctx = await browser.newContext({ baseURL, viewport: { width: v.width, height: v.height }, colorScheme: v.scheme });
      await openAsCoach(ctx);
      const page = await ctx.newPage();
      await page.goto("/app");
      await expect(page.getByRole("heading", { name: "Nowe u podopiecznych" })).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(700);
      if (v.open) await page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>("main details").forEach((d) => (d.open = true)));
      await page.screenshot({ path: join(OUT, `coach-no-plan-${v.id}.png`), fullPage: true });
      await ctx.close();
    }
  });
});
