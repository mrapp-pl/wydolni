import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Exercise history on the athlete card (#2023), local mode: session A is ticked, session B (a copy with the same
// exercise) shows the "Historia" toggle with a trend, a text list and the suggested load. Screenshots light/dark/390
// go to test-results/strength/ when STRENGTH_SHOTS=1.
const OUT = join(process.cwd(), "test-results", "strength");
const SHOTS = process.env.STRENGTH_SHOTS === "1";

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  for (const s of [
    { id: "390", w: 390, h: 844, scheme: "light" as const },
    { id: "390-dark", w: 390, h: 844, scheme: "dark" as const },
    { id: "desktop", w: 1280, h: 800, scheme: "light" as const },
  ]) {
    await page.emulateMedia({ colorScheme: s.scheme });
    await page.setViewportSize({ width: s.w, height: s.h });
    await page.waitForTimeout(450);
    await page.screenshot({ path: join(OUT, `${name}--${s.id}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 390, height: 844 });
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength: history and suggested load on the exercise card", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Dodaj trening" }).click();
  }
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Hip thrust");
  await row.locator('input[data-field="repsText"]').fill("10");
  await row.locator('input[data-field="sets"]').fill("2");
  await row.locator('input[data-field="rir"]').fill("rir2");
  await row.locator('input[data-field="loadText"]').fill("40kg");
  await row.locator('input[data-field="loadText"]').blur();
  await page.getByRole("button", { name: "Kopiuj trening" }).click();
  await expect(page.getByRole("heading", { name: "Trening B" })).toBeVisible();

  await page.goto("/app/silownia");
  await expect(page.getByRole("heading", { name: "Hip thrust" })).toBeVisible();
  await page.getByText("Historia").first().click();
  await expect(page.getByText("Brak historii tego ćwiczenia")).toBeVisible();
  await shot(page, "history-empty");

  // Tick every set of the first session as planned, then open the second one.
  const asPlanned = page.getByRole("button", { name: /zgodnie z planem$/ });
  const total = await asPlanned.count();
  for (let i = 0; i < total; i++) await asPlanned.first().click();
  await page.getByRole("button", { name: /Trening B/ }).click();
  await page.getByText("Historia").first().click();
  await expect(page.getByRole("img", { name: "Najcięższa seria w ostatnich treningach" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Wartości" })).toContainText("40 kg × 10");
  await expect(page.getByText("Podpowiedź: zostań przy 40 kg.")).toBeVisible();
  const box = await page.getByRole("button", { name: "Użyj 40 kg" }).boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);
  await shot(page, "history-suggestion");
  await page.getByRole("button", { name: "Użyj 40 kg" }).click();
  await expect(page.getByRole("button", { name: "Wróć do planu" })).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
});
