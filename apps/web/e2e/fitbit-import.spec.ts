import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { grantHealthConsent } from "./fixtures/consent";
import { test } from "./fixtures/interactive";
import { zipStored } from "../../../packages/data/src/xlsx";

// Fitbit Google Takeout JSON import (#2106): preview first, weight unit chosen by the user, save writes the days.
// Screenshots (light, dark, 390 px) go to test-results/fitbit/ with SHOTS=1.
const sleep = JSON.stringify([
  { dateOfSleep: "2026-12-02", startTime: "2026-12-01T23:05:30.000", endTime: "2026-12-02T06:50:30.000", minutesAsleep: 421, mainSleep: true },
  { dateOfSleep: "2026-12-02", minutesAsleep: 38, mainSleep: false },
]);
const rhr = JSON.stringify([{ dateTime: "12/02/26 00:00:00", value: { date: "12/02/26", value: 51.6, error: 5 } }]);
const weight = JSON.stringify([{ date: "12/02/26", time: "07:30:00", weight: 160 }]);

for (const scheme of ["light", "dark"] as const) {
  test(`fitbit takeout import: preview and save (${scheme}, 390 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/app/polaczenia");
    await grantHealthConsent(page);
    const card = page.locator("section, div").filter({ has: page.getByRole("heading", { name: /Import z Fitbit/ }) }).last();
    await page.getByLabel("Jednostka wagi na koncie Fitbit").selectOption("lb");
    await page.getByTestId("fitbit-file-input").setInputFiles([
      { name: "sleep-2026-12-01.json", mimeType: "application/json", buffer: Buffer.from(sleep) },
      { name: "resting_heart_rate-2026-12-01.json", mimeType: "application/json", buffer: Buffer.from(rhr) },
      { name: "weight-2026-12-01.json", mimeType: "application/json", buffer: Buffer.from(weight) },
      { name: "steps-2026-12-01.json", mimeType: "application/json", buffer: Buffer.from("[]") },
    ]);
    await expect(card.getByText("Dni z danymi — waga: 1 · sen: 1 · tętno spoczynkowe: 1.")).toBeVisible();
    await expect(card.getByText(/steps-2026-12-01\.json/)).toBeVisible();
    if (process.env.SHOTS === "1") {
      const dir = join(process.cwd(), "test-results", "fitbit");
      mkdirSync(dir, { recursive: true });
      await card.getByRole("button", { name: "Zapisz 1 dni" }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(dir, `fitbit-${scheme}-390.png`) });
    }
    await card.getByRole("button", { name: "Zapisz 1 dni" }).click();
    await expect(card.getByText(/Zapisano 1 dni/)).toBeVisible();
    const saved = await page.evaluate(() => Object.values(localStorage).join(""));
    expect(saved).toContain("72.6");
    expect(saved).toContain("421");
  });
}

test("fitbit takeout import: a Takeout ZIP is read without unzipping", async ({ page }) => {
  const enc = new TextEncoder();
  const zip = zipStored([
    ["Takeout/Fitbit/Global Export Data/sleep-2026-12-01.json", enc.encode(sleep)],
    ["Takeout/Fitbit/Global Export Data/resting_heart_rate-2026-12-01.json", enc.encode(rhr)],
    ["Takeout/Mail/All mail.mbox", enc.encode("From x")],
  ]);
  await page.goto("/app/polaczenia");
  await grantHealthConsent(page);
  await page.getByTestId("fitbit-file-input").setInputFiles({ name: "takeout-20261215.zip", mimeType: "application/zip", buffer: Buffer.from(zip) });
  await expect(page.getByText("Dni z danymi — sen: 1 · tętno spoczynkowe: 1.")).toBeVisible();
});
