import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// #2005: the athlete strength screen works from the keyboard alone — focus is never dropped to the page when a
// set is ticked or undone, and every set button says which set it is for. Local mode, no login.
test.use({ viewport: { width: 1280, height: 800 } });

async function writePlan(page: Page): Promise<void> {
  await page.goto("/app/trener/silowy");
  await page.getByLabel("Nazwa planu").fill("Siła zimą");
  await page.getByRole("button", { name: "Utwórz plan" }).click();
  if (!(await page.getByRole("heading", { name: "Trening A" }).isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "Dodaj trening" }).click();
  }
  await expect(page.getByRole("heading", { name: "Trening A" })).toBeVisible();
  await page.getByRole("button", { name: "Dodaj ćwiczenie" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ćwiczenie 1" });
  await row.locator('input[data-field="exercise"]').fill("Hip thrust");
  await row.locator('input[data-field="repsText"]').fill("8");
  await row.locator('input[data-field="sets"]').fill("2");
  await row.locator('input[data-field="loadText"]').fill("40kg");
  await row.locator('input[data-field="loadText"]').blur();
  await page.waitForTimeout(400);
}

const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    return { tag: el?.tagName ?? "", name: el?.getAttribute("aria-label") ?? el?.textContent?.trim() ?? "" };
  });

test("athlete screen: tick and undo sets from the keyboard without losing focus", async ({ page }) => {
  await writePlan(page);
  await page.goto("/app/silownia");
  await expect(page.getByRole("heading", { name: "Hip thrust" })).toBeVisible();

  // Every set button names its set (screen readers hear "Seria 1: zgodnie z planem", not just "Zgodnie z planem").
  const asPlanned = page.getByRole("button", { name: /^Seria \d+: zgodnie z planem$/ });
  await expect(asPlanned).toHaveCount(2);
  await expect(page.getByRole("button", { name: /^Zmień: Seria 1$/ })).toHaveCount(1);

  // Tick set 1 with Enter: the set collapses, focus stays inside the exercise card (not on <body>).
  await asPlanned.first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Zrobione zgodnie z planem").first()).toBeVisible();
  let f = await focused(page);
  expect(f.tag, `focus after tick: ${JSON.stringify(f)}`).not.toBe("BODY");
  expect(f.name).toMatch(/Seria/);

  // Undo with Enter: the set reopens, focus again stays on a control of that set.
  await page.getByRole("button", { name: /^Cofnij: Seria 1$/ }).focus();
  await page.keyboard.press("Enter");
  await expect(asPlanned).toHaveCount(2);
  f = await focused(page);
  expect(f.tag, `focus after undo: ${JSON.stringify(f)}`).not.toBe("BODY");
  expect(f.name).toMatch(/Seria 1/);

  // Open the editor from the keyboard and cancel with Escape or the cancel button: focus returns to the set.
  await page.getByRole("button", { name: /^Zmień: Seria 2$/ }).focus();
  await page.keyboard.press("Enter");
  const cancel = page.getByRole("button", { name: "Anuluj" }).first();
  await cancel.focus();
  await page.keyboard.press("Enter");
  await expect(asPlanned).toHaveCount(2);
  f = await focused(page);
  expect(f.tag, `focus after cancel: ${JSON.stringify(f)}`).not.toBe("BODY");
  expect(f.name).toMatch(/Seria 2/);
});

test("athlete screen: ticking the last set keeps focus when the exercise card re-renders as done", async ({ page }) => {
  await writePlan(page);
  await page.goto("/app/silownia");
  await expect(page.getByRole("heading", { name: "Hip thrust" })).toBeVisible();
  const asPlanned = page.getByRole("button", { name: /^Seria \d+: zgodnie z planem$/ });
  // Set 1 by keyboard, then the last set: the exercise becomes done and its card switches to the finished layout.
  await asPlanned.first().focus();
  await page.keyboard.press("Enter");
  await expect(asPlanned).toHaveCount(1);
  await asPlanned.first().focus();
  await page.keyboard.press("Enter");
  await expect(asPlanned).toHaveCount(0);
  await expect(page.getByText("Zrobione ćwiczenia: 1 z 1").first()).toBeVisible();
  const f = await focused(page);
  expect(f.tag, `focus after the last set: ${JSON.stringify(f)}`).not.toBe("BODY");
  expect(f.name).toMatch(/Seria 2/);
});
