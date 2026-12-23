import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Main strength path in local mode (no login): empty states -> coach writes a week -> athlete ticks sets.
// Last step: the coach sees plan vs done on the execution view (#2021), reads the athlete's note and replies.
// Screenshots (light/dark/390/desktop) go to test-results/strength/ when STRENGTH_SHOTS=1.
const OUT = join(process.cwd(), "test-results", "strength");
const SHOTS = process.env.STRENGTH_SHOTS === "1";

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  const sizes = [
    { id: "390", w: 390, h: 844, scheme: "light" as const },
    { id: "390-dark", w: 390, h: 844, scheme: "dark" as const },
    { id: "desktop", w: 1280, h: 800, scheme: "light" as const },
    { id: "desktop-dark", w: 1280, h: 800, scheme: "dark" as const },
  ];
  for (const s of sizes) {
    await page.emulateMedia({ colorScheme: s.scheme });
    await page.waitForTimeout(450); // colour transitions on buttons
    await page.setViewportSize({ width: s.w, height: s.h });
    await page.screenshot({ path: join(OUT, `${name}--${s.id}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 390, height: 844 });
}

async function noHorizontalScroll(page: Page): Promise<void> {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "horizontal overflow").toBeLessThanOrEqual(1);
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength: empty states, coach writes a week, athlete ticks sets", async ({ page }) => {
  // Athlete screen without a plan: empty state with a way to the editor.
  await page.goto("/app/silownia");
  await expect(page.getByRole("heading", { name: "Nie masz jeszcze planu siłowego" })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "athlete-empty");
  await page.getByRole("link", { name: "Napisz plan" }).click();

  // Editor without a plan: name the plan first.
  await expect(page.getByRole("heading", { name: "Nie ma jeszcze planu siłowego" })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "coach-empty");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();

  // Add a session with one exercise written in spreadsheet notation.
  await expect(page.getByRole("button", { name: "Dodaj trening" })).toBeVisible();
  if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Dodaj trening" }).click();
  }
  await expect(page.getByRole("heading", { name: "Trening A" })).toBeVisible();
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Hip thrust");
  await row.locator('input[data-field="repsText"]').fill("8+8");
  await row.locator('input[data-field="sets"]').fill("2");
  await row.locator('input[data-field="rir"]').fill("rir2");
  await row.locator('input[data-field="tempo"]').fill("2011");
  await row.locator('input[data-field="restText"]').fill("(30s)150s");
  await row.locator('input[data-field="loadText"]').fill("40kg");
  // Comment and video sit behind a disclosure on a phone.
  await expect(row.locator('input[data-field="coachComment"]')).toBeHidden();
  await row.getByRole("button", { name: /Komentarz i film/ }).click();
  await expect(row.locator('input[data-field="coachComment"]')).toBeVisible();
  await row.locator('input[data-field="coachComment"]').fill("Pauza na górze");
  await row.locator('input[data-field="coachComment"]').blur();
  await expect(row.locator('input[data-field="rir"]')).not.toHaveAttribute("aria-invalid", "true");
  await noHorizontalScroll(page);
  await shot(page, "coach-editor");

  // Date of the session and a copy of it (the copy starts without a date).
  await page.getByLabel("Data treningu").fill("2026-12-14");
  await expect(page.getByLabel("Data treningu")).toHaveValue("2026-12-14");
  await page.getByRole("button", { name: "Kopiuj trening" }).click();
  await expect(page.getByRole("heading", { name: "Trening B" })).toBeVisible();
  await expect(page.getByLabel("Data treningu").nth(1)).toHaveValue("");
  await noHorizontalScroll(page);
  await shot(page, "coach-editor-copy");
  await page.getByRole("button", { name: "Usuń trening" }).nth(1).click();
  await page.getByRole("button", { name: "Usuń", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Trening B" })).toHaveCount(0);

  // Athlete: the plan is shown in one line; every set has its own named "as planned" button.
  await page.goto("/app/silownia");
  await expect(page.getByRole("heading", { name: "Hip thrust" })).toBeVisible();
  await expect(page.getByText("Pauza na górze").first()).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "athlete-session");
  const asPlanned = page.getByRole("button", { name: /zgodnie z planem$/ });
  const total = await asPlanned.count();
  expect(total).toBeGreaterThanOrEqual(2);
  await asPlanned.first().click();
  await expect(page.getByText("Zrobione zgodnie z planem").first()).toBeVisible();
  // Primary set action: 44 px on touch (pointer: coarse), 40 px with a mouse (design "Kokpit", button-styles.ts).
  const coarse = await page.evaluate(() => window.matchMedia("(pointer: coarse)").matches);
  const box = await page.getByRole("button", { name: /zgodnie z planem$/ }).first().boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(coarse ? 44 : 40);
  await shot(page, "athlete-set-done");

  // The tick survives a reload (data lives on the device).
  await page.reload();
  await expect(page.getByText("Zrobione zgodnie z planem").first()).toBeVisible();

  // Athlete leaves a note for the coach on the exercise.
  await page.getByRole("button", { name: /notatk/i }).first().click();
  const note = page.getByLabel("Notatka dla trenera").first();
  await note.fill("Maszyna zamiast sztangi, lekko w prawym biodrze");
  await note.blur();
  await expect(page.getByText("Notatka zapisana").first()).toBeVisible();

  // Coach: execution view shows plan next to what was done, in words (colour is never the only signal).
  await page.goto("/app/trener/silowy/wykonanie");
  await expect(page.getByRole("heading", { name: "Hip thrust", level: 3 })).toBeVisible();
  await expect(page.getByText("Plan:").first()).toBeVisible();
  await expect(page.getByText("Wykonanie:").first()).toBeVisible();
  await expect(page.getByText("Maszyna zamiast sztangi, lekko w prawym biodrze")).toBeVisible();
  await expect(page.getByText("Czeka na odpowiedź").first()).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "coach-execution");

  // Coach replies; the reply is saved and survives a reload.
  const reply = page.getByLabel("Twoja odpowiedź").first();
  await reply.fill("Ok, zostań przy maszynie; biodro daj znać za tydzień");
  await page.getByRole("button", { name: "Zapisz odpowiedź" }).first().click();
  await expect(page.getByText("Odpowiedź zapisana.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Twoja odpowiedź").first()).toHaveValue("Ok, zostań przy maszynie; biodro daj znać za tydzień");
  await expect(page.getByText("Czeka na odpowiedź")).toHaveCount(0);
  await shot(page, "coach-execution-replied");

  // Athlete: the reply is marked as new on the card; once seen, the marker goes away on the next visit.
  await page.goto("/app/silownia");
  await expect(page.getByText("Ok, zostań przy maszynie; biodro daj znać za tydzień")).toBeVisible();
  await expect(page.getByText("Nowa", { exact: true }).first()).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "athlete-coach-reply-new");
  await page.reload();
  await expect(page.getByText("Ok, zostań przy maszynie; biodro daj znać za tydzień")).toBeVisible();
  await expect(page.getByText("Nowa", { exact: true })).toHaveCount(0);
});
