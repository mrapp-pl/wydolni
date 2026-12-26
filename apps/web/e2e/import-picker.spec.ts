import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { grantHealthConsent } from "./fixtures/consent";
import { test } from "./fixtures/interactive";

// "Czym mierzysz?" on Połączenia (#2190): device → steps → the right import. SHOTS=<directory> also saves screenshots.
const VIEWS = [
  { name: "light-390", colorScheme: "light", width: 390 },
  { name: "dark-390", colorScheme: "dark", width: 390 },
  { name: "light-desktop", colorScheme: "light", width: 1280 },
] as const;

for (const view of VIEWS) {
  test(`import picker leads to the right import (${view.name})`, async ({ page }) => {
    await page.setViewportSize({ width: view.width, height: 844 });
    await page.emulateMedia({ colorScheme: view.colorScheme });
    const shot = async (name: string) => {
      const dir = process.env.SHOTS;
      if (!dir) return;
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: join(dir, `picker-${name}-${view.name}.png`) });
    };
    await page.goto("/app/polaczenia");
    const picker = page.locator("section", { has: page.getByRole("heading", { name: "Czym mierzysz?" }) }).last();
    await expect(picker).toBeVisible();
    await shot("start");
    await picker.getByRole("button", { name: "Garmin" }).click();
    await expect(picker.getByRole("listitem").filter({ hasText: "Export Your Data" })).toBeVisible();
    await shot("garmin");
    // Sleep and heart rate are health data: the first click leads to the consent card in place of the import.
    const toCard = picker.getByRole("button", { name: "Przejdź do karty „Import z Garmin”" });
    await toCard.click();
    await expect(page.getByRole("heading", { name: "Waga i regeneracja to Dane o zdrowiu" })).toBeFocused();
    await page.waitForTimeout(800);
    await shot("consent");
    await grantHealthConsent(page);
    await toCard.click();
    await expect(page.locator("#garmin-import-title")).toBeFocused();
    await expect(page.locator("#garmin-import-title")).toBeInViewport();
    await page.waitForTimeout(800);
    await shot("garmin-card");
    await picker.getByRole("button", { name: "Strava", exact: true }).click();
    await picker.getByRole("link", { name: "Otwórz Dziennik" }).click();
    await expect(page).toHaveURL(/\/app\/dziennik$/);
    await expect(page.getByTestId("journal-file-input")).toBeAttached();
  });
}
