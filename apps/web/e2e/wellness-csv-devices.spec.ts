import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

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
