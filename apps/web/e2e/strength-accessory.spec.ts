import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Accessory block (#2025): coach types lines, athlete ticks them with one tap. Screenshots with STRENGTH_SHOTS=1.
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

test("strength accessory: coach adds lines, athlete ticks one", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  await expect(page.getByRole("heading", { name: "Akcesoria i mobilność" })).toBeVisible();
  const field = page.getByLabel("Nowe ćwiczenie akcesoryjne");
  await field.fill("clamshells 3x12 na stronę");
  await field.press("Enter");
  await field.fill('deska 2x 80"');
  await field.press("Enter");
  await expect(page.getByText("clamshells · 3 × 12 · na stronę").first()).toBeVisible();
  await expect(page.getByText('deska · 2 × 80"').first()).toBeVisible();
  await shot(page, "accessory-coach");

  await page.goto("/app/silownia");
  const tick = page.getByLabel("Zaznacz jako zrobione: clamshells");
  await expect(tick).toBeVisible();
  await tick.check();
  await expect(page.getByText("Zrobione: 1 z 2")).toBeVisible();
  await shot(page, "accessory-athlete");
});
