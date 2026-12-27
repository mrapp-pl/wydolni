import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Coach editor, local mode (#2267): "Duplikuj" copies the whole exercise row right under the original.
// Screenshots (light, dark, 390 px) go to test-results/strength-duplicate/ when STRENGTH_SHOTS=1.
const OUT = join(process.cwd(), "test-results", "strength-duplicate");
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

test("strength editor: duplicating an exercise copies every field under the original", async ({ page }) => {
  await page.goto("/app/silownia");
  await page.getByRole("link", { name: "Napisz plan" }).click();
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Dodaj trening" }).click();
  }
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const first = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await first.locator('input[data-field="exercise"]').fill("Przysiad");
  await first.locator('input[data-field="repsText"]').fill("8+8");
  await first.locator('input[data-field="sets"]').fill("3");
  await first.locator('input[data-field="loadText"]').fill("60kg");
  await first.locator('input[data-field="loadText"]').blur();

  await first.getByRole("button", { name: /Duplikuj/ }).click();
  const names = page.locator('input[data-field="exercise"]');
  await expect(names).toHaveCount(2);
  await expect(names.nth(0)).toHaveValue("Przysiad");
  await expect(names.nth(1)).toHaveValue("Przysiad");
  await expect(page.locator('input[data-field="repsText"]').nth(1)).toHaveValue("8+8");
  await expect(page.locator('input[data-field="sets"]').nth(1)).toHaveValue("3");
  await expect(page.locator('input[data-field="loadText"]').nth(1)).toHaveValue("60kg");

  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "horizontal overflow").toBeLessThanOrEqual(1);
  const box = await page.getByRole("button", { name: /Duplikuj/ }).first().boundingBox();
  expect(box?.height ?? 0, "touch target").toBeGreaterThanOrEqual(40);
  await shot(page, "coach-editor-duplicated");

  // The copy survives a reload (data lives on the device).
  await page.reload();
  await expect(page.locator('input[data-field="exercise"]')).toHaveCount(2);
});
