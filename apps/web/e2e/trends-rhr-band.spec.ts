import { expect, test, type Page } from "@playwright/test";

// #2346: Trends shows the resting heart rate against the user's own normal band (local mode, seeded wellness days).
const U = "00000000-0000-4000-8000-000000000001";
const day = (back: number) => {
  const d = new Date();
  d.setDate(d.getDate() - back);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const stamp = new Date().toISOString();

async function seed(page: Page, rhr: (back: number) => number | null): Promise<void> {
  const wellness = Array.from({ length: 40 }, (_, i) => ({
    id: `w${i}`, user_id: U, day: day(i), weight_kg: 70, steps: null, sleep_minutes: 420, sleep_quality: null,
    resting_hr: rhr(i), hrv_ms: null, mood: null, energy: null, readiness: null, note: null, source: "manual", created_at: stamp, updated_at: stamp,
  }));
  await page.goto("/app");
  await page.evaluate((w) => localStorage.setItem("wydolni:v1:wellness_days", JSON.stringify(w)), wellness);
  await page.goto("/app/trendy");
  const enable = page.getByRole("button", { name: /Włącz/ }).first();
  await enable.waitFor({ timeout: 5000 }).catch(() => undefined);
  if (await enable.isVisible().catch(() => false)) {
    await page.getByRole("checkbox").first().check();
    await enable.click();
  }
}

test.use({ viewport: { width: 390, height: 844 } });

test("RHR band: three days above the own band are named; no horizontal overflow", async ({ page }) => {
  await seed(page, (b) => (b <= 2 ? 62 : 52 + (b % 3)));
  const card = page.getByTestId("rhr-band");
  await expect(card).toBeVisible();
  await expect(card).toContainText("od 3 dni");
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "horizontal overflow at 390 px").toBeLessThanOrEqual(1);
  if (process.env.TRENDS_SHOTS === "1") {
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/rhr/rhr-390-${scheme}.png` });
    }
  }
});

test("RHR band: a single spike is no verdict; too few readings say how many are missing", async ({ page }) => {
  await seed(page, (b) => (b === 0 ? 70 : 52 + (b % 3)));
  await expect(page.getByTestId("rhr-band")).toContainText("mieszczą się w Twoim zwykłym zakresie");
  await seed(page, (b) => (b < 4 || b > 9 ? null : 55));
  await expect(page.getByTestId("rhr-band")).toContainText("Za mało danych");
});
