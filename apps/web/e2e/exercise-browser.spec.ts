import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";
import { seedGym } from "./fixtures/exercise-seed";

// Exercise browser in the gym module, local mode, invented data: search and filters kept in the address, the exercise
// page with the user's film and results, "add to plan" with undo, a film link added, the module switched off.
// Screenshots (light/dark, 390 and desktop) go to test-results/strength/ when STRENGTH_SHOTS=1.
const OUT = join(process.cwd(), "test-results", "strength");
const SHOTS = process.env.STRENGTH_SHOTS === "1";
const LIST = "/app/silownia/cwiczenia";
const PHONE = { width: 390, height: 844 };
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

async function shot(page: Page, name: string, fullPage = true): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  for (const [id, size] of [["390", PHONE], ["desktop", { width: 1280, height: 800 }]] as const) {
    await page.setViewportSize(size);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(450); // colour transitions
      await page.screenshot({ path: join(OUT, `exercise-${name}--${id}-${scheme}.png`), fullPage });
    }
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize(PHONE);
}

async function noHorizontalScroll(page: Page): Promise<void> {
  for (const width of [320, PHONE.width]) {
    await page.setViewportSize({ width, height: PHONE.height });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
  }
}

async function axeViolations(page: Page): Promise<string[]> {
  await page.waitForTimeout(400);
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    type V = { id: string; nodes: { target: unknown[] }[] };
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: V[] }> } }).axe;
    const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return res.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" ; ")}`);
  });
}

const count = (page: Page) => page.getByRole("status").filter({ hasText: /ćwicze/ });
const rows = (page: Page) => page.getByRole("list", { name: "Ćwiczenia", exact: true }).getByRole("listitem");

test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

test("browse: from the gym screen, search and filters survive a reload and Back", async ({ page }) => {
  await seedGym(page);
  await page.goto("/app/trener/silowy");
  await expect(page.getByRole("link", { name: "Baza ćwiczeń" })).toBeVisible();
  await shot(page, "entry-editor", false);
  await page.goto("/app/silownia");
  await expect(page.getByRole("link", { name: "Baza ćwiczeń" })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "entry-gym", false);
  await page.getByRole("link", { name: "Baza ćwiczeń" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Baza ćwiczeń" })).toBeVisible();
  await expect(count(page)).toHaveText("448 ćwiczeń");
  await expect(rows(page)).toHaveCount(448);
  await noHorizontalScroll(page);
  expect(await axeViolations(page), "list").toEqual([]);
  await shot(page, "list", false);

  // Back from an exercise far down the list returns to it, not to the top.
  const far = rows(page).nth(300).getByRole("link");
  await far.scrollIntoViewIfNeeded();
  await far.click();
  await expect(page).toHaveURL(new RegExp(`${LIST}/`));
  await expect(page.getByRole("heading", { name: "Dodaj do planu" })).toBeVisible();
  await page.goBack();
  await expect(rows(page).nth(300)).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));

  await page.getByLabel("Szukaj ćwiczenia").fill("RDL");
  await expect(rows(page).first()).toContainText("Rumuński martwy ciąg");
  await page.getByLabel("Sprzęt").selectOption({ label: "Bez sprzętu" });
  await expect(rows(page).first()).toContainText("Rumuński martwy ciąg na jednej nodze");
  await expect(page).toHaveURL(/szukaj=RDL&sprzet=bodyweight/);
  const filtered = await count(page).textContent();
  await shot(page, "filtered", false);

  await page.reload();
  await expect(page.getByLabel("Szukaj ćwiczenia")).toHaveValue("RDL");
  await expect(count(page)).toHaveText(filtered ?? "");

  // Typing and opening a row at once still keeps the newest filter for Back.
  await page.getByLabel("Szukaj ćwiczenia").fill("wykrok");
  await rows(page).filter({ hasText: "Wykrok" }).first().getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: /Wykrok/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel("Szukaj ćwiczenia")).toHaveValue("wykrok");
  await expect(page.getByLabel("Sprzęt")).toHaveValue("bodyweight");
  await rows(page).first().getByRole("link").click();
  await page.getByRole("link", { name: "Baza ćwiczeń" }).click();
  await expect(page.getByLabel("Szukaj ćwiczenia")).toHaveValue("wykrok");

  await page.getByLabel("Szukaj ćwiczenia").fill("qqqq");
  await expect(count(page)).toHaveText("0 ćwiczeń");
  await expect(page.getByText("Nic nie pasuje.")).toBeVisible();
  await shot(page, "empty", false);
  await page.getByRole("button", { name: "Wyczyść filtry" }).click();
  await expect(count(page)).toHaveText("448 ćwiczeń");
  await expect(page.getByLabel("Szukaj ćwiczenia")).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`${LIST}$`));
});

test("exercise: own film and results, add to a session, undo", async ({ page }) => {
  await seedGym(page);
  await page.goto(`${LIST}/romanian-deadlift`);
  await expect(page.getByRole("heading", { level: 1, name: "Rumuński martwy ciąg" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Otwórz film/ })).toHaveAttribute("href", "https://example.com/rdl");
  await expect(page.getByText(/70 kg × 8/)).toBeAttached();
  await expect(page.getByText(/instrukc/i)).toHaveCount(0);

  // The first unfinished session is preselected; another one can be chosen.
  const session = page.getByLabel("Trening", { exact: true });
  await expect(session.locator("option:checked")).toHaveText("Tydz. 1 · Trening D");
  await noHorizontalScroll(page);
  expect(await axeViolations(page), "exercise").toEqual([]);
  await shot(page, "card");

  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await expect(page.getByText("Dodano: Tydz. 1 · Trening D.")).toBeVisible();
  expect(await axeViolations(page), "added").toEqual([]);
  await shot(page, "added");
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(page.getByText("Usunięto z planu.")).toBeVisible();
  await expect(page.getByText("Usunięto z planu.")).toBeFocused();

  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await page.getByRole("link", { name: "Otwórz plan" }).click();
  await expect(page.locator('input[data-field="exercise"]').filter({ visible: true }).last()).toHaveValue("Rumuński martwy ciąg");
});

test("exercise: a film link can be added; a bad address is refused", async ({ page }) => {
  await seedGym(page);
  await page.goto(`${LIST}/plank`);
  await expect(page.getByText("Nie masz jeszcze filmu do tego ćwiczenia.")).toBeVisible();
  await shot(page, "no-film");
  await page.getByRole("button", { name: "Dodaj link do filmu" }).click();
  await expect(page.getByLabel("Link do filmu")).toBeFocused();
  await page.getByLabel("Link do filmu").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Zapisz link" }).click();
  await expect(page.getByText("Wklej pełny adres")).toBeVisible();
  await shot(page, "film-form");
  await page.getByLabel("Link do filmu").fill("https://example.com/deska");
  await page.getByRole("button", { name: "Zapisz link" }).click();
  await expect(page.getByText("Link zapisany.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: /Otwórz film/ })).toHaveAttribute("href", "https://example.com/deska");
});

test("exercise: without a plan there is a way to write one; an unknown key leads back", async ({ page }) => {
  await seedGym(page, { plan: false });
  await page.goto(`${LIST}/plank`);
  await expect(page.getByText("Nie masz jeszcze planu siłowego.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Napisz plan" })).toHaveAttribute("href", "/app/trener/silowy");
  await shot(page, "no-plan");
  await page.goto(`${LIST}/nie-ma-takiego`);
  await expect(page.getByText("Nie ma takiego ćwiczenia w bazie.")).toBeVisible();
});

test("module off: no way in, and a direct address shows only the hint", async ({ page }) => {
  await seedGym(page, { modules: ["running"] });
  await page.goto("/app/silownia");
  await expect(page.locator('main a[href="/app/ustawienia"]').first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Baza ćwiczeń" })).toHaveCount(0);
  await page.goto(LIST);
  await expect(page.locator('main a[href="/app/ustawienia"]').first()).toBeVisible();
  await expect(page.getByLabel("Szukaj ćwiczenia")).toHaveCount(0);
  await shot(page, "module-off", false);
});
