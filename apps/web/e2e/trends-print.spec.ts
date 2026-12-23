import { expect, test, type Page } from "@playwright/test";

// #2197: Trends prints as a clean A4 page — week notes, week-on-week line, 8-week table and sleep, no menus or charts.
// Local mode with seeded weight, sleep and runs; the screen view keeps everything.
const U = "00000000-0000-4000-8000-000000000001";
const day = (back: number) => {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const stamp = new Date().toISOString();

async function seed(page: Page): Promise<void> {
  const wellness = Array.from({ length: 30 }, (_, i) => ({
    id: `w${i}`, user_id: U, day: day(i), weight_kg: 70 + (i % 3) * 0.2, steps: null, sleep_minutes: 420 + (i % 4) * 15, sleep_quality: null,
    resting_hr: null, hrv_ms: null, mood: null, energy: null, readiness: null, note: null, source: "manual", created_at: stamp, updated_at: stamp,
  }));
  const runs = [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24, 26].map((b, i) => ({
    id: `r${b}`, user_id: U, local_date: day(b), started_at: `${day(b)}T07:00:00.000Z`, sport: "run", distance_m: (6 + (i % 4) * 2) * 1000,
    duration_s: (6 + (i % 4) * 2) * 330, elapsed_s: null, avg_hr: null, max_hr: null, avg_cadence: null, avg_power: null, elevation_gain_m: null,
    elevation_loss_m: null, external_id: null, notes: null, plan_day_id: null, rpe: null, shoe_id: null, source: "manual", source_expires_at: null,
    source_synced_at: null, title: null, training_load: null, catalog_unit_id: null, created_at: stamp, updated_at: stamp,
  }));
  await page.goto("/app");
  await page.evaluate(
    ([w, r]) => {
      localStorage.setItem("wydolni:v1:wellness_days", JSON.stringify(w));
      localStorage.setItem("wydolni:v1:activities", JSON.stringify(r));
    },
    [wellness, runs] as const,
  );
  await page.goto("/app/trendy");
  const enable = page.getByRole("button", { name: /Włącz/ }).first();
  await enable.waitFor({ timeout: 5000 }).catch(() => undefined);
  if (await enable.isVisible().catch(() => false)) {
    await page.getByRole("checkbox").first().check();
    await enable.click();
  }
  await expect(page.getByTestId("week-load-intake")).toBeVisible();
}

test.use({ viewport: { width: 390, height: 844 } });

test("Trends print: only the text cards, black on white, one or two A4 pages; screen unchanged", async ({ page }) => {
  await seed(page);
  // Screen: the print button is there, navigation and charts stay.
  await expect(page.getByRole("button", { name: "Drukuj / zapisz jako PDF" })).toBeVisible();
  await expect(page.getByRole("navigation").first()).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "horizontal overflow at 390 px").toBeLessThanOrEqual(1);
  if (process.env.TRENDS_SHOTS === "1") {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/trends/screen-390-${scheme}.png` });
    }
    await page.emulateMedia({ colorScheme: "light" });
  }

  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  for (const id of ["week-observations", "week-load-intake", "sleep-consistency"]) await expect(page.getByTestId(id)).toBeVisible();
  await expect(page.getByText(/^Trendy — /)).toBeVisible();
  await expect(page.getByRole("button", { name: "Drukuj / zapisz jako PDF" })).toBeHidden();
  await expect(page.getByTestId("patterns-card")).toBeHidden();
  await expect(page.locator("nav:visible")).toHaveCount(0);
  // White page even when the screen is dark (no black margins on the sheet).
  const bg = await page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.body).backgroundColor]);
  expect(bg).toEqual(["rgb(255, 255, 255)", "rgb(255, 255, 255)"]);

  const pdf = await page.pdf({ format: "A4", printBackground: true });
  const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  expect(pages, "A4 pages").toBeGreaterThanOrEqual(1);
  expect(pages, "A4 pages").toBeLessThanOrEqual(2);
  if (process.env.TRENDS_SHOTS === "1") {
    const { writeFileSync, mkdirSync } = await import("node:fs");
    mkdirSync("test-results/trends", { recursive: true });
    writeFileSync("test-results/trends/trends-print.pdf", pdf);
  }
});
