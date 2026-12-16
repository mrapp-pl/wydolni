import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// Garmin export weight (#2189): a *_userBioMetrics.json file adds weight days to the Garmin preview.
// Screenshots (light, dark, 390 px) go to test-results/garmin/ with SHOTS=1.
const bio = JSON.stringify([
  { metaData: { calendarDate: "2026-12-01T00:00:00.0" }, weight: 72400.0 },
  { metaData: { calendarDate: "2026-12-02T00:00:00.0" }, weight: 72100.0 },
]);

for (const scheme of ["light", "dark"] as const) {
  test(`garmin import: weight from the biometrics file (${scheme}, 390 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/app/polaczenia");
    await page.getByTestId("garmin-file-input").setInputFiles({ name: "123_userBioMetrics.json", mimeType: "application/json", buffer: Buffer.from(bio) });
    await expect(page.getByText("Sen: 0 · tętno spoczynkowe: 0 · HRV: 0 · waga: 2 (liczba dni)")).toBeVisible();
    const save = page.getByRole("button", { name: "Zapisz 2 dni" });
    if (process.env.SHOTS === "1") {
      const dir = join(process.cwd(), "test-results", "garmin");
      mkdirSync(dir, { recursive: true });
      await save.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(dir, `garmin-weight-${scheme}-390.png`) });
    }
    await save.click();
    const saved = await page.evaluate(() => Object.values(localStorage).join(""));
    expect(saved).toContain("72.4");
    expect(saved).toContain("72.1");
  });
}
