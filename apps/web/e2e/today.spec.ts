import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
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
});
