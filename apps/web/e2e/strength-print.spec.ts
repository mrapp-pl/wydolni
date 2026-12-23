import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Print a week (#2026): the sheet is hidden on screen, shows the coach's raw notation under print media,
// and fits A4 portrait. PDF goes to test-results/strength/ when STRENGTH_SHOTS=1.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength: print sheet of a week", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  await expect(page.getByRole("heading", { name: "Trening A" })).toBeVisible();
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Hip thrust");
  await row.locator('input[data-field="repsText"]').fill("8+8");
  await row.locator('input[data-field="rir"]').fill("rir2");
  await row.locator('input[data-field="tempo"]').fill("2011");
  await row.locator('input[data-field="restText"]').fill("(30s)150s");
  await row.locator('input[data-field="loadText"]').fill("40kg");
  await row.locator('input[data-field="loadText"]').blur();
  await expect(page.getByRole("button", { name: "Drukuj tydzień" })).toBeVisible();

  const sheet = page.locator(".strength-print");
  await expect(sheet).toBeHidden(); // screen: not shown
  await page.emulateMedia({ media: "print" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("8+8")).toBeVisible();
  await expect(sheet.getByText("(30s)150s")).toBeVisible();
  await expect(sheet.getByText("Użyty ciężar")).toBeVisible();
  if (process.env.STRENGTH_SHOTS === "1") {
    mkdirSync(join(process.cwd(), "test-results", "strength"), { recursive: true });
    await page.pdf({ path: join(process.cwd(), "test-results", "strength", "print-week.pdf"), format: "A4" });
  }
  await page.emulateMedia({ media: "screen" });
  await expect(sheet).toBeHidden();

  // Athlete screen has the same button.
  await page.goto("/app/silownia");
  await expect(page.getByRole("button", { name: "Drukuj tydzień" })).toBeVisible();
});
