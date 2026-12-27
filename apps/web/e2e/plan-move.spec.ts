import { expect, test, type Page } from "@playwright/test";
import { addDays, startOfWeek, todayLocal } from "@wydolni/core/calendar";
import { seedPanel } from "./fixtures/panel-seed";

// Moving a planned session to another day of its week: by mouse, by a held finger and with buttons (WCAG 2.5.7).
// The next week is used, so the result does not depend on the weekday of the run. Invented data, local mode.

const monday = addDays(startOfWeek(todayLocal()), 7);
const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/** Opens next week and returns a day with a session and a free day of it. */
async function nextWeek(page: Page) {
  await seedPanel(page);
  await page.goto("/app/plan");
  await page.getByRole("button", { name: "Następny tydzień" }).click();
  await expect(page.locator(`[data-drag-day="${monday}"]`)).toBeVisible();
  const planned: string[] = [];
  for (const d of week) if (/km, Plan/.test((await page.locator(`[data-drag-day="${d}"]`).getAttribute("aria-label")) ?? "")) planned.push(d);
  return { from: planned[0]!, busy: planned[1]!, to: week.find((d) => !planned.includes(d))! };
}

const center = async (page: Page, day: string) => {
  const box = (await page.locator(`[data-drag-day="${day}"]`).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const label = (page: Page, day: string) => page.locator(`[data-drag-day="${day}"]`);

test("mouse: a session is dragged to a free day and undone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { from, to } = await nextWeek(page);
  await label(page, from).scrollIntoViewIfNeeded();
  const [a, b] = [await center(page, from), await center(page, to)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText(/^Przeniesiono na/)).toBeVisible();
  await expect(label(page, to)).toHaveAttribute("aria-label", /km, Plan/);
  await expect(label(page, to)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(label(page, from)).toHaveAttribute("aria-label", /km, Plan/);
});

test("mouse: a day that already has a session refuses the drop and says so", async ({ page }) => {
  const { from, busy } = await nextWeek(page);
  await label(page, from).scrollIntoViewIfNeeded();
  const [a, b] = [await center(page, from), await center(page, busy)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByText(/nie da się przenieść/)).toBeVisible();
  await expect(label(page, from)).toHaveAttribute("aria-label", /km, Plan/);
});

test("keyboard: the buttons in the day card move the session and the focus follows it", async ({ page }) => {
  const { from } = await nextWeek(page);
  await label(page, from).click();
  await page.locator("summary", { hasText: "Więcej" }).first().click();
  const target = page.getByRole("group", { name: "Przenieś na inny dzień" }).getByRole("button").first();
  await target.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Przeniesiono na/)).toBeVisible();
  await expect(page.locator("[data-drag-day]:focus")).toHaveAttribute("aria-label", /km, Plan/);
});

test.describe("touch", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("a held finger moves the session and the page stays still", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "real touch input goes through CDP");
    const { from, to } = await nextWeek(page);
    await label(page, from).scrollIntoViewIfNeeded();
    const [a, b] = [await center(page, from), await center(page, to)];
    const before = await page.evaluate(() => window.scrollY);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", p?: { x: number; y: number }) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
    await touch("touchStart", a);
    await page.waitForTimeout(500);
    for (let i = 1; i <= 8; i++) await touch("touchMove", { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + 3 * i });
    await touch("touchEnd");
    await expect(page.getByText(/^Przeniesiono na/)).toBeVisible();
    await expect(label(page, to)).toHaveAttribute("aria-label", /km, Plan/);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
  });
});
