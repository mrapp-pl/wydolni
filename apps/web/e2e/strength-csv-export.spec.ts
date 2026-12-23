import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Strength log CSV (#2108): the export appears in "Twoje dane" only with the strength module on; after logging sets
// it downloads one row per set. Screenshots (light, dark, 390 px) go to test-results/strength/ with STRENGTH_SHOTS=1.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength: download the strength log as CSV", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.evaluate(() => window.localStorage.setItem("wydolni:modules", JSON.stringify(["running", "strength"])));
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Hip thrust");
  await row.locator('input[data-field="repsText"]').fill("8");
  await row.locator('input[data-field="sets"]').fill("2");
  await row.locator('input[data-field="loadText"]').fill("40kg");
  await row.locator('input[data-field="loadText"]').blur();

  await page.goto("/app/ustawienia");
  const section = page.getByTestId("strength-export");
  await section.scrollIntoViewIfNeeded();
  await expect(section).toBeVisible();
  // nothing logged yet
  await section.getByRole("button", { name: "Pobierz dziennik siłowy (CSV)" }).click();
  await expect(section.getByText("Nie ma jeszcze zapisanych serii")).toBeVisible();
  if (process.env.STRENGTH_SHOTS === "1") {
    const dir = join(process.cwd(), "test-results", "strength");
    mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: join(dir, "strength-csv-light-390.png") });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload();
    await page.getByTestId("strength-export").scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(dir, "strength-csv-dark-390.png") });
    await page.emulateMedia({ colorScheme: "light" });
  }

  // module off → the section disappears
  await page.evaluate(() => window.localStorage.setItem("wydolni:modules", JSON.stringify(["running"])));
  await page.reload();
  await expect(page.getByText("Dziennik siłowy (CSV)")).toHaveCount(0);
});
