import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Remove a whole week in the coach editor (#2253). Screenshots with STRENGTH_SHOTS=1.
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
    await page.screenshot({ path: join(OUT, `${name}--${s.id}.png`) });
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 390, height: 844 });
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength editor: remove a copied week, later weeks are renumbered", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  await page.getByRole("button", { name: "Kopiuj tydzień" }).click();
  await page.getByRole("button", { name: "Utwórz tydzień 2" }).click();
  await page.getByRole("button", { name: "Dodaj tydzień" }).click();
  await expect(page.getByRole("button", { name: "Tydzień 3" })).toBeVisible();
  await page.getByRole("button", { name: "Tydzień 2" }).click();

  const remove = page.getByRole("button", { name: "Usuń tydzień" });
  expect((await remove.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await remove.click();
  await expect(page.getByText(/Usunąć tydzień 2 razem z treningami \(1\) i ćwiczeniami \(1\)/)).toBeVisible();
  await shot(page, "remove-week-confirm");
  await page.getByRole("dialog").getByRole("button", { name: "Usuń", exact: true }).click();

  await expect(page.getByRole("button", { name: "Tydzień 3" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tydzień 2" })).toBeVisible();
  await shot(page, "remove-week-after");
});
