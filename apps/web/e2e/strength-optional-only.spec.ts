import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// A session with only optional exercises: no "0 of 0" bar, a plain line instead (#2259).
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
  ];
  for (const s of sizes) {
    await page.emulateMedia({ colorScheme: s.scheme });
    await page.setViewportSize({ width: s.w, height: s.h });
    await page.waitForTimeout(450);
    await page.screenshot({ path: join(OUT, `${name}--${s.id}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 390, height: 844 });
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("strength: optional-only session shows a line, not an empty progress bar", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Dodatki");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Dodaj trening" }).click();
  }
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Rolowanie");
  await row.locator('input[data-field="repsText"]').fill("10");
  await row.locator('input[data-field="sets"]').fill("2");
  await row.getByLabel("Tylko jeśli starczy czasu").check();
  await row.locator('input[data-field="exercise"]').blur();

  await page.goto("/app/silownia");
  await expect(page.getByRole("heading", { name: "Rolowanie" })).toBeVisible();
  await expect(page.getByText("Tylko ćwiczenia opcjonalne", { exact: false })).toBeVisible();
  await expect(page.getByText(/Zrobione ćwiczenia: 0 z 0/)).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  // Local mode (no login): the "stays on this device" note is shown (it is hidden when signed in).
  await expect(page.getByText("Zapisy zostają na tym urządzeniu.")).toBeVisible();
  await shot(page, "athlete-optional-only");
});
