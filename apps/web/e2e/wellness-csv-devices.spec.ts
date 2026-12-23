import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { grantHealthConsent } from "./fixtures/consent";
import { test } from "./fixtures/interactive";

// Body-data CSV import recognises device exports (#2105): an Oura file shows "Rozpoznany plik: Oura" and the skipped
// columns before anything is saved. Screenshots (light, dark, 390 px) go to test-results/wellness/ with SHOTS=1.
const OURA = [
  "summary_date,score,total_sleep_duration,lowest_heart_rate,average_hrv,temperature_delta",
  "2026-12-01,82,27000,48,61,-0.1",
  "2026-12-02,75,25230,50,59,0.2",
].join("\n");

for (const scheme of ["light", "dark"] as const) {
  test(`wellness CSV: Oura export is recognised (${scheme}, 390 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/app/polaczenia");
    await grantHealthConsent(page);
    await page.getByTestId("wellness-csv-input").setInputFiles({ name: "oura.csv", mimeType: "text/csv", buffer: Buffer.from(OURA) });
    const note = page.getByTestId("wellness-csv-source");
    await expect(note).toContainText("Rozpoznany plik: Oura.");
    await expect(note).toContainText("score, temperature_delta");
    await expect(page.getByRole("button", { name: /Zapisz/ })).toBeVisible();
    if (process.env.SHOTS === "1") {
      const dir = join(process.cwd(), "test-results", "wellness");
      mkdirSync(dir, { recursive: true });
      await note.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(dir, `oura-${scheme}-390.png`) });
    }
  });
}

// Fitbit's own export (#2131 review): sections, dashed dates, bare Weight → the user picks kg / lb.
const FITBIT = [
  "Body",
  "Date,Weight,BMI,Fat",
  '"12-01-2026","160","22.4","0"',
  "",
  "Sleep",
  "Start Time,End Time,Minutes Asleep",
  '"12-01-2026 11:05PM","12-02-2026 2:00AM","170"',
  '"12-02-2026 2:30AM","12-02-2026 6:50AM","250"',
].join("\n");

for (const scheme of ["light", "dark"] as const) {
  test(`wellness CSV: Fitbit export asks for the weight unit (${scheme}, 390 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/app/polaczenia");
    await grantHealthConsent(page);
    await page.getByTestId("wellness-csv-input").setInputFiles({ name: "fitbit.csv", mimeType: "text/csv", buffer: Buffer.from(FITBIT) });
    await expect(page.getByTestId("wellness-csv-source")).toContainText("Rozpoznany plik: Fitbit.");
    const unit = page.getByLabel("Jednostka wagi w pliku");
    await expect(unit).toHaveValue("kg");
    await unit.selectOption("lb");
    await expect(page.getByText("Waga: 1 · sen: 1")).toBeVisible();
    if (process.env.SHOTS === "1") {
      const dir = join(process.cwd(), "test-results", "wellness");
      mkdirSync(dir, { recursive: true });
      await unit.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(dir, `fitbit-unit-${scheme}-390.png`) });
    }
    await page.getByRole("button", { name: /Zapisz 2 dni/ }).click();
    await expect(page.getByText(/Zapisano 2 dni/)).toBeVisible();
    const saved = await page.evaluate(() => Object.values(localStorage).join(""));
    expect(saved).toContain("72.6");
    expect(saved).toContain("420");
  });
}
