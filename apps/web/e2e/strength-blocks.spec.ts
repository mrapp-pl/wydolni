import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Coach editor, local mode (#2272): save ticked rows as a block, insert it into another week — rows identical.
// Screenshots (light, dark, 390 px) go to test-results/strength-blocks/ when STRENGTH_SHOTS=1.
const OUT = join(process.cwd(), "test-results", "strength-blocks");
const SHOTS = process.env.STRENGTH_SHOTS === "1";

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(450);
    await page.screenshot({ path: join(OUT, `${name}--390${scheme === "dark" ? "-dark" : ""}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength editor: a saved block lands in another week with identical rows", async ({ page }) => {
  await page.goto("/app/silownia");
  await page.getByRole("link", { name: "Napisz plan" }).click();
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Dodaj trening" }).click();
  }
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Hip thrust");
  await row.locator('input[data-field="repsText"]').fill("8+8");
  await row.locator('input[data-field="sets"]').fill("3");
  await row.locator('input[data-field="loadText"]').fill("40kg");
  await row.locator('input[data-field="loadText"]').blur();

  await row.getByLabel("Zaznacz do zestawu").check();
  await page.getByRole("button", { name: /Zapisz jako zestaw/ }).click();
  await page.getByLabel("Nazwa zestawu").fill("Pośladki");
  await shot(page, "block-save");
  await page.getByRole("button", { name: "Zapisz zestaw", exact: true }).click();
  await expect(page.getByText("Zapisano zestaw „Pośladki” (ćwiczeń: 1).")).toBeVisible();

  await page.getByRole("button", { name: "Dodaj tydzień" }).click();
  await page.getByRole("button", { name: "Tydzień 2" }).click();
  await page.getByRole("button", { name: "Wstaw zestaw" }).first().click();
  await shot(page, "block-insert");
  await page.getByRole("button", { name: /Wstaw „Pośladki”/ }).click();
  await expect(page.locator('input[data-field="exercise"]').first()).toHaveValue("Hip thrust");
  await expect(page.locator('input[data-field="repsText"]').first()).toHaveValue("8+8");
  await expect(page.locator('input[data-field="sets"]').first()).toHaveValue("3");
  await expect(page.locator('input[data-field="loadText"]').first()).toHaveValue("40kg");

  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "horizontal overflow").toBeLessThanOrEqual(1);
});
