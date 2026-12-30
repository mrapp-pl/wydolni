import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { zipStored } from "../../../packages/data/src/xlsx";

// Polar Flow account export (#2150): a ZIP with training-session files → preview → save as journal summaries.
// Screenshots (light, dark, 390 px) go to test-results/polar/ with SHOTS=1.
const enc = new TextEncoder();
const run = { sport: "RUNNING", name: "Poranny bieg", startTime: "2026-12-01T07:00:00.000", timeZoneOffset: 60, duration: "PT3012.5S", distance: 10012.4, averageHeartRate: 151, maximumHeartRate: 172 };
const gym = { sport: "STRENGTH_TRAINING", startTime: "2026-12-02T18:00:00.000", timeZoneOffset: 60, exercises: [{ duration: "PT55M" }] };
const zip = zipStored([
  ["polar-user-data-export/training-session-2026-12-01-1.json", enc.encode(JSON.stringify(run))],
  ["polar-user-data-export/training-session-2026-12-02-2.json", enc.encode(JSON.stringify(gym))],
  ["polar-user-data-export/account-data.json", enc.encode("{}")],
  ["polar-user-data-export/training-session-broken.json", enc.encode("{not json")],
]);

for (const scheme of ["light", "dark"] as const) {
  test(`polar flow import: preview and save (${scheme}, 390 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/app/polaczenia");
    await page.getByTestId("polar-file-input").setInputFiles({ name: "polar-user-data-export.zip", mimeType: "application/zip", buffer: Buffer.from(zip) });
    await expect(page.getByText(/Znaleziono 2 treningi: 2 nowe, 0 duplikatów/)).toBeVisible();
    await expect(page.getByText("Pominięte pliki: 1.")).toBeVisible();
    const save = page.getByRole("button", { name: "Zapisz nowe treningi (2)" });
    if (process.env.SHOTS === "1") {
      const dir = join(process.cwd(), "test-results", "polar");
      mkdirSync(dir, { recursive: true });
      await save.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(dir, `polar-${scheme}-390.png`) });
    }
    await save.click();
    await expect(page.getByText("Zapisano treningi: 2. Znajdziesz je w Dzienniku.")).toBeVisible();
    // the same file again: both are duplicates now, nothing new to save
    await page.getByTestId("polar-file-input").setInputFiles({ name: "polar-user-data-export.zip", mimeType: "application/zip", buffer: Buffer.from(zip) });
    await expect(page.getByText(/2 duplikaty/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Zapisz nowe treningi/ })).toHaveCount(0);
  });
}
