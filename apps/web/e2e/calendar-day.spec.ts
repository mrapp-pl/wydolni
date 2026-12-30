import { expect, test } from "@playwright/test";
import { addDays, formatDayLabel, todayLocal } from "@wydolni/core/calendar";
import { seedPanel } from "./fixtures/panel-seed";

// The calendar as the one place for a day: open it from the keyboard, enter weight and sleep, get the focus back.
// Local mode with invented data; run after `pnpm --filter @wydolni/web build`.

const day = addDays(todayLocal(), -1);

test("a day opens from the keyboard, takes weight and sleep and returns the focus", async ({ page }) => {
  await seedPanel(page);
  await page.goto(`/app/zywienie/kalendarz`);
  await page.getByText("Miesiąc", { exact: true }).click();
  const cell = page.locator(`[role="gridcell"][data-date="${todayLocal()}"]`);
  await cell.focus();
  await page.keyboard.press("ArrowLeft");
  const yesterday = page.locator(`[data-date="${day}"]`);
  await expect(yesterday).toBeFocused();
  await page.keyboard.press("Enter");

  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: formatDayLabel(day, "weekdayDate") })).toBeVisible();
  await sheet.getByRole("button", { name: "Zmień wagę i sen" }).focus();
  await page.keyboard.press("Enter");
  const weight = sheet.getByLabel("Waga (kg)");
  await expect(weight).toBeFocused();
  await weight.fill("67,3");
  await sheet.getByLabel("Sen (np. 7:30)").fill("8:15");
  await page.keyboard.press("Enter");
  await expect(sheet.getByText("Zapisano.")).toBeVisible();
  await expect(sheet).toContainText("67,3 kg");
  await expect(sheet.getByRole("button", { name: "Zmień wagę i sen" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(yesterday).toBeFocused();
  await expect(yesterday).toHaveAttribute("aria-label", /waga 67,3 kg/);
});

test("the day sheet steps to the neighbouring day and keeps the keyboard", async ({ page }) => {
  await seedPanel(page);
  await page.goto(`/app/zywienie/kalendarz?dzien=${day}`);
  const sheet = page.getByRole("dialog");
  const heading = (date: string) => sheet.getByRole("heading", { name: formatDayLabel(date, "weekdayDate") });
  await expect(heading(day)).toBeVisible();
  await sheet.getByRole("button", { name: "Poprzedni dzień" }).click();
  await expect(heading(addDays(day, -1))).toBeVisible();
  // From a control inside the day, which the step replaces: the arrows must keep working.
  await sheet.getByRole("button", { name: /wagę i sen/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(heading(day)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(heading(todayLocal())).toBeVisible();
});

test("month cells fit a 390 px phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedPanel(page);
  await page.goto(`/app/zywienie/kalendarz`);
  await page.getByText("Miesiąc", { exact: true }).click();
  await expect(page.locator('[role="gridcell"]').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const overflowing = await page.locator('[role="gridcell"]').evaluateAll((cells) => cells.filter((c) => c.scrollWidth > c.clientWidth + 1).length);
  expect(overflowing).toBe(0);
});
