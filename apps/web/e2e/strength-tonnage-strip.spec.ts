import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Weekly tonnage strip on the athlete screen after one set is done as planned (#2225).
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

test("strength: weekly tonnage strip appears after a done set", async ({ page }) => {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Dodaj trening" }).click();
  }
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Przysiad");
  await row.locator('input[data-field="repsText"]').fill("10");
  await row.locator('input[data-field="sets"]').fill("2");
  await row.locator('input[data-field="loadText"]').fill("100kg");
  await row.locator('input[data-field="loadText"]').blur();

  await page.goto("/app/silownia");
  await expect(page.getByText("Tonaż tygodniowo")).toHaveCount(0);
  await page.getByRole("button", { name: /zgodnie z planem$/ }).first().click();
  const strip = page.getByRole("list").filter({ has: page.getByLabel(/w toku/) });
  await expect(strip.getByRole("listitem")).toHaveCount(6);
  await expect(page.getByLabel(/w toku/)).toContainText("1,0 t");
  await shot(page, "athlete-tonnage-strip");
});
