import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// #2061: with the strength module off, no strength entry point is shown (menu, dashboard, calendar day sheet);
// switching it on shows them again and nothing is deleted. Local mode only: the choice lives in
// localStorage["wydolni:modules"] (with a read hint in "wydolni:modulesHint"), the plan in the device store.
// Screenshots at 390 px (both states) go to test-results/strength/ when STRENGTH_SHOTS=1.
const OUT = join(process.cwd(), "test-results", "strength");
const SHOTS = process.env.STRENGTH_SHOTS === "1";
const MODULES_KEY = "wydolni:modules";
const HINT_KEY = "wydolni:modulesHint";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

function localToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(450);
    await page.screenshot({ path: join(OUT, `${name}--390${scheme === "dark" ? "-dark" : ""}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: "light" });
}

async function setModules(page: Page, modules: string[]): Promise<void> {
  // Written the way the app writes it without an account: device choice plus the hint read before the first load.
  await page.evaluate(
    ([key, hint, value]) => {
      window.localStorage.setItem(key!, value!);
      window.localStorage.setItem(hint!, value!);
    },
    [MODULES_KEY, HINT_KEY, JSON.stringify(modules)],
  );
}

/** Entry points that lead to the strength screens, whatever the viewport hides behind a menu. */
const strengthLinks = (page: Page) => page.locator('a[href^="/app/silownia"]');

async function writePlan(page: Page, date: string): Promise<void> {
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
  await row.locator('input[data-field="sets"]').blur();
  await page.getByLabel("Data treningu").fill(date);
  await expect(page.getByLabel("Data treningu")).toHaveValue(date);
}

async function openToday(page: Page): Promise<void> {
  await page.goto("/app/zywienie/kalendarz");
  // Local mode: the calendar sits behind the nutrition consent card; tick it as a user would (stays on this device).
  const enable = page.getByRole("button", { name: /Włącz moduł/ }).first();
  await enable.waitFor({ timeout: 5000 }).catch(() => undefined);
  if (await enable.isVisible().catch(() => false)) {
    await page.getByRole("checkbox").first().check();
    await enable.click();
  }
  // Week list is the default view; today's row carries aria-current="date".
  await page.locator('button[aria-current="date"]').first().click();
}

test("strength module off hides every entry point, on shows them, data stays", async ({ page }) => {
  const today = localToday();
  await page.goto("/app");
  await setModules(page, ["running", "nutrition", "strength"]);
  await writePlan(page, today);

  // On: menu / dashboard link, calendar day sheet link.
  await page.goto("/app");
  await expect(strengthLinks(page).first()).toBeAttached();
  await shot(page, "module-on-dashboard");
  await openToday(page);
  await expect(page.locator(`a[href="/app/silownia?dzien=${today}"]`)).toBeVisible();
  await shot(page, "module-on-calendar");

  // Off: the same screens have no strength link at all.
  await setModules(page, ["running", "nutrition"]);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Zacznij od dzisiejszego dnia" }).or(page.locator("main")).first()).toBeVisible();
  await expect(strengthLinks(page)).toHaveCount(0);
  await expect(page.locator('a[href="/app/trener/silowy"]')).toHaveCount(0);
  await shot(page, "module-off-dashboard");
  await openToday(page);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(strengthLinks(page)).toHaveCount(0);
  await shot(page, "module-off-calendar");

  // A direct URL still works and says how to switch the module on (nothing was deleted).
  await page.goto("/app/silownia");
  await expect(page.getByText(/Moduł „Siłownia” jest wyłączony/)).toBeVisible();
  await expect(page.getByRole("link", { name: /ustawieni/i }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hip thrust" })).toBeVisible();
  await shot(page, "module-off-direct-url");
  // The plan editor and the plan-vs-done view say the same, and still open the plan.
  await page.goto("/app/trener/silowy");
  await expect(page.getByText(/Moduł „Siłownia” jest wyłączony/)).toBeVisible();
  await expect(page.locator('input[data-field="exercise"]').first()).toHaveValue("Hip thrust");
  await shot(page, "module-off-editor");
  await page.goto("/app/trener/silowy/wykonanie");
  await expect(page.getByText(/Moduł „Siłownia” jest wyłączony/)).toBeVisible();

  // On again: links are back and the plan is intact.
  await setModules(page, ["running", "nutrition", "strength"]);
  await page.goto("/app/silownia");
  await expect(page.getByText(/Moduł „Siłownia” jest wyłączony/)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Hip thrust" })).toBeVisible();
  await page.goto("/app/trener/silowy");
  await expect(page.locator('input[data-field="exercise"]').first()).toHaveValue("Hip thrust");
  await expect(page.getByText(/Moduł „Siłownia” jest wyłączony/)).toHaveCount(0);
  await page.goto("/app");
  await expect(strengthLinks(page).first()).toBeAttached();

  // Settings switch it off again: the menu drops the entry at once, the choice survives a reload.
  await page.goto("/app/ustawienia");
  const strengthBox = page.getByRole("checkbox", { name: /Siłownia/ });
  await expect(strengthBox).toBeChecked();
  await strengthBox.uncheck();
  await expect(page.getByText("Zapisane w tej przeglądarce.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: /Siłownia/ })).not.toBeChecked();
  await page.goto("/app");
  await expect(strengthLinks(page)).toHaveCount(0);
});
