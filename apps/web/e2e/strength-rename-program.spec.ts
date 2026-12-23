import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Rename a program in the coach editor (#2264). Screenshots with STRENGTH_SHOTS=1.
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

test("strength editor: rename the program, save stays off until the name changes", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();

  const rename = page.getByRole("button", { name: "Zmień nazwę planu" });
  expect((await rename.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await expect(rename).toHaveAttribute("aria-expanded", "false");
  await rename.click();
  await expect(rename).toHaveAttribute("aria-expanded", "true");

  const save = page.getByRole("button", { name: "Zapisz nazwę" });
  await expect(save).toBeDisabled();
  await page.getByLabel("Nazwa planu").fill("  Siła wiosną  ");
  await expect(save).toBeEnabled();
  await shot(page, "rename-open");
  await save.click();

  await expect(save).toHaveCount(0);
  await shot(page, "rename-after");
  // The saved name is only visible by reopening the form (a single program shows no title on screen).
  await rename.click();
  await expect(page.getByLabel("Nazwa planu")).toHaveValue("Siła wiosną");
});
