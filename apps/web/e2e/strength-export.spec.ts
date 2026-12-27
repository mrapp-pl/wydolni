import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Download a strength program as .xlsx in the import layout (#2096). Screenshots go to test-results/strength/
// when STRENGTH_SHOTS=1 (light and dark, 390 px).
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength: download the program as .xlsx", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  await expect(page.getByRole("heading", { name: "Trening A" })).toBeVisible();

  // Nothing to download yet: a clear message instead of an empty file.
  await page.getByRole("button", { name: "Pobierz .xlsx" }).click();
  await expect(page.getByRole("status").filter({ hasText: "nie ma jeszcze ćwiczeń" })).toBeVisible();

  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Hip thrust");
  await row.locator('input[data-field="repsText"]').fill("8+8");
  await row.locator('input[data-field="loadText"]').fill("40kg");
  await row.locator('input[data-field="loadText"]').blur();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Pobierz .xlsx" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("silownia-sila-zima.xlsx");
  await expect(page.getByRole("status").filter({ hasText: "Pobrano plik silownia-sila-zima.xlsx" })).toBeVisible();

  if (process.env.STRENGTH_SHOTS === "1") {
    const dir = join(process.cwd(), "test-results", "strength");
    mkdirSync(dir, { recursive: true });
    const group = page.getByRole("group", { name: "Tygodnie" });
    await group.scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(dir, "export-light-390.png") });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await page.getByRole("group", { name: "Tygodnie" }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(dir, "export-dark-390.png") });
    await page.emulateMedia({ colorScheme: "light" });
  }
});
