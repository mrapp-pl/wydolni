import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

// 8-week table as CSV (#2178): the Trends card offers "Pobierz tabelę (CSV)". Runs are seeded in the device store
// (synthetic rows). Screenshots (light, dark, 390 px) go to test-results/week-table/ with SHOTS=1.
const USER = "00000000-0000-4000-8000-000000000001";

function localDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function runs() {
  return [-3, -10, -17, -24].map((offset, i) => ({
    id: `00000000-0000-4000-9000-00000000000${i}`,
    created_at: `${localDay(offset)}T07:00:00.000Z`,
    updated_at: null,
    user_id: USER, source: "manual", external_id: null, sport: "run", title: null,
    started_at: `${localDay(offset)}T07:00:00.000Z`, local_date: localDay(offset),
    duration_s: 3000, elapsed_s: 3000, distance_m: 10000, elevation_gain_m: null, elevation_loss_m: null,
    avg_hr: null, max_hr: null, avg_power: null, avg_cadence: null, training_load: null, rpe: null, notes: null,
    catalog_unit_id: null, catalog_unit_code: null, plan_day_id: null, shoe_id: null, source_synced_at: null, source_expires_at: null,
  }));
}

function weights() {
  return Array.from({ length: 30 }, (_, i) => ({
    id: `00000000-0000-4000-9100-${String(i).padStart(12, "0")}`,
    created_at: `${localDay(-i)}T06:00:00.000Z`, updated_at: null, user_id: USER, day: localDay(-i), source: "manual",
    weight_kg: 72 + (i % 3) * 0.2, sleep_minutes: null, resting_hr: null, hrv_ms: null, steps: null,
    energy: null, mood: null, note: null, readiness: null, sleep_quality: null,
  }));
}

async function grantConsents(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  for (let i = 0; i < 3; i++) {
    const enable = page.getByRole("button", { name: /Włącz moduł/ }).first();
    if (!(await enable.isVisible().catch(() => false))) return;
    const box = page.getByRole("checkbox").first();
    if (await box.isVisible().catch(() => false)) await box.check();
    await enable.click();
    await page.waitForTimeout(500);
  }
}

for (const scheme of ["light", "dark"] as const) {
  test(`trends: download the 8-week table as CSV (${scheme}, 390 px)`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/app/trendy");
    await page.evaluate(([a, w]) => {
      window.localStorage.setItem("wydolni:v1:activities", JSON.stringify(a));
      window.localStorage.setItem("wydolni:v1:wellness_days", JSON.stringify(w));
    }, [runs(), weights()] as const);
    await page.reload();
    await grantConsents(page);
    const card = page.getByTestId("week-load-intake");
    await expect(card).toBeVisible();
    const button = card.getByRole("button", { name: "Pobierz tabelę (CSV)" });
    await button.scrollIntoViewIfNeeded();
    if (process.env.SHOTS === "1") {
      const dir = join(process.cwd(), "test-results", "week-table");
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: join(dir, `week-table-${scheme}-390.png`) });
    }
    const downloading = page.waitForEvent("download");
    await button.click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^wydolni-8-tygodni-\d{4}-\d{2}-\d{2}\.csv$/);
  });
}
