import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Food-diary CSV import reads a meal-time column into eaten_at (#2204). Screenshots (light, dark, 390 px) go to
// test-results/nutrition-csv/ with SHOTS=1.
const CSV = "Data;Godzina;Posiłek;Nazwa;Kcal\n2026-12-01;7:30;Śniadanie;Owsianka;400\n2026-12-01;13.15;Obiad;Zupa;350\n2026-12-01;;Kolacja;Kanapka;300\n";

/** Gives every consent the screen asks for; each accepted one removes its own button. */
async function grantConsents(page: Page): Promise<void> {
  const enable = page.getByRole("button", { name: /Włącz moduł/ });
  await expect(enable.first()).toBeVisible();
  for (let left = await enable.count(); left > 0; left--) {
    await page.getByRole("checkbox").first().check();
    await enable.first().click();
    await expect(enable).toHaveCount(left - 1);
  }
}

for (const scheme of ["light", "dark"] as const) {
  test(`nutrition CSV import keeps meal times (${scheme}, 390 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/app/zywienie");
    await grantConsents(page);
    await page.getByText("Produkty i przepisy, dane do wyliczeń, eksport").click();
    await page.getByTestId("csv-file-input").setInputFiles({ name: "dziennik.csv", mimeType: "text/csv", buffer: Buffer.from(CSV) });
    const note = page.getByText("Plik ma kolumnę z godziną. Zapiszemy ją przy wpisach (wpisy z godziną: 2).");
    await expect(note).toBeVisible();
    if (process.env.SHOTS === "1") {
      const dir = join(process.cwd(), "test-results", "nutrition-csv");
      mkdirSync(dir, { recursive: true });
      await note.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(dir, `nutrition-csv-time-${scheme}-390.png`) });
    }
    await page.getByRole("button", { name: "Dodaj 3 posiłki" }).click();
    await expect.poll(async () => page.evaluate(() => window.localStorage.getItem("wydolni:v1:meals") ?? "")).toContain("2026-12-01T06:30:00.000Z");
    const meals = await page.evaluate(() => window.localStorage.getItem("wydolni:v1:meals") ?? "");
    expect(meals).toContain("2026-12-01T12:15:00.000Z");
  });
}
