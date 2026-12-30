import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { addDays, daysBetween, todayLocal } from "@wydolni/core/calendar";
import { test } from "./fixtures/interactive";
import { monday, seedRunner } from "./fixtures/ready-plan-seed";

// Ready strength plans, local mode, invented data: from the empty gym screen to a saved plan, next to a running plan,
// with a strength plan already there, a failed save and undo.
// Screenshots (light/dark, 390 and desktop) go to test-results/strength-plans/ when STRENGTH_SHOTS=1.
const OUT = join(process.cwd(), "test-results", "strength-plans");
const SHOTS = process.env.STRENGTH_SHOTS === "1";
const READY = "/app/silownia/gotowe-plany";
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
      await page.screenshot({ path: join(OUT, `${name}--${id}-${scheme}.png`), fullPage });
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

type Row = Record<string, unknown>;
const stored = (page: Page, table: string): Promise<Row[]> =>
  page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? "[]") as Record<string, unknown>[], `wydolni:v1:${table}`);
const start = (page: Page) => page.getByRole("button", { name: "Zacznij ten plan" });

test.use({ viewport: PHONE, hasTouch: true, isMobile: true });

test("from the empty gym screen to the first session, then undo", async ({ page }) => {
  await seedRunner(page);
  await page.goto("/app/silownia");
  await expect(page.getByText("Nie masz jeszcze planu siłowego")).toBeVisible();
  await shot(page, "entry-gym-empty", false);
  await page.locator("main").getByRole("link", { name: "Wybierz gotowy plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Gotowe plany siłowe" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Siła w domu" })).toBeVisible();
  await expect(page.getByText("Nie widzimy planu biegowego")).toBeVisible();
  await noHorizontalScroll(page);
  expect(await axeViolations(page), "picker").toEqual([]);
  await shot(page, "home");

  await page.getByText("Tydzień 5 ·").click();
  await expect(page.getByText("Wykrok w tył").first()).toBeVisible();

  await start(page).click();
  await expect(page.getByText("Plan „Siła w domu” zapisany")).toBeFocused();
  expect(await axeViolations(page), "saved").toEqual([]);
  await shot(page, "saved", false);
  expect(await stored(page, "strength_sessions")).toHaveLength(16);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(page.getByText("Cofnięte. Planu nie ma już na liście.")).toBeFocused();
  for (const table of ["strength_programs", "strength_sessions", "strength_prescriptions"]) expect(await stored(page, table)).toEqual([]);

  await start(page).click();
  await page.getByRole("link", { name: "Otwórz trening" }).click();
  await expect(page.getByRole("heading", { name: "Przysiad bez obciążenia" })).toBeVisible();
  await expect(page.getByText("Wskazówka").first()).toBeVisible();
  await expect(page.getByText("Od trenera")).toHaveCount(0);
  await shot(page, "gym-first-session", false);
});

test("next to a running plan: after hard runs, never before one, quiet before the race", async ({ page }) => {
  await seedRunner(page, { running: true });
  await page.goto(READY);
  await page.getByText("Na siłowni").click();
  await page.getByText("Ćwiczę regularnie").click();
  await expect(page.getByRole("heading", { name: "Siłownia: dla ćwiczących regularnie" })).toBeVisible();
  await expect(page.getByText("Dzień mocnego biegu: najpierw bieg, potem siła.").first()).toBeVisible();
  for (const n of [2, 3, 4, 5, 6, 7, 8]) await page.getByText(new RegExp(`^Tydzień ${n} ·`)).click();
  await expect(page.getByText(/Lżejszy, bo zbliża się start\.|blisko jest start/).first()).toBeVisible();
  await noHorizontalScroll(page);
  expect(await axeViolations(page), "running plan").toEqual([]);
  await shot(page, "gym-running-plan");
  await start(page).click();
  await expect(page.getByText("zapisany")).toBeVisible();
  const race = addDays(monday(), 41);
  const days = (await stored(page, "strength_sessions")).map((s) => String(s.planned_on)).sort();
  expect(days.length).toBeGreaterThanOrEqual(12);
  for (const [i, day] of days.entries()) {
    const left = daysBetween(day, race);
    expect(left > 3 || left < -1, `${day} near the race`).toBe(true);
    if (day <= addDays(monday(), 69)) expect([1, 3, 4]).toContain(daysBetween(monday(), day) % 7);
    if (i > 0) expect(daysBetween(days[i - 1]!, day)).toBeGreaterThanOrEqual(2);
  }
});

test("the race season plan and own days", async ({ page }) => {
  await seedRunner(page);
  await page.goto(READY);
  await page.getByText("Ćwiczę regularnie").click();
  await page.getByText("Sezon startów").click();
  await expect(page.getByRole("heading", { name: "Siła w sezonie startów" })).toBeVisible();
  await page.getByText("Wybiorę dni").click();
  await page.getByLabel("Drugi dzień").selectOption({ label: "wtorek" });
  await expect(page.getByText("Zostaw między treningami co najmniej jeden dzień przerwy.")).toBeVisible();
  await expect(start(page)).toBeDisabled();
  expect(await axeViolations(page), "days too close").toEqual([]);
  await page.getByLabel("Drugi dzień").selectOption({ label: "piątek" });
  await expect(start(page)).toBeEnabled();
  await shot(page, "season-own-days");
});

test("a plan already there stays as it is; the user says when the new one starts", async ({ page }) => {
  await seedRunner(page, { plan: "dated" });
  await page.goto(READY);
  await expect(page.getByText("Masz już plan „Siła zimą”")).toBeVisible();
  await expect(page.getByLabel("Od kiedy?")).toHaveCount(0);
  await noHorizontalScroll(page);
  expect(await axeViolations(page), "existing plan").toEqual([]);
  await shot(page, "existing-plan", false);
  const before = [(await stored(page, "strength_programs"))[0], ...(await stored(page, "strength_sessions"))];
  await start(page).click();
  await expect(page.getByText("zapisany")).toBeVisible();
  const [old, added] = await stored(page, "strength_programs");
  const sessions = await stored(page, "strength_sessions");
  expect([old, ...sessions.slice(0, 2)]).toEqual(before);
  const last = addDays(todayLocal(), 5);
  expect(sessions.slice(2).every((s) => String(s.planned_on) > last)).toBe(true);

  // Each link opens the new plan, although the older one has the nearest session; both stay on the list.
  await page.getByRole("link", { name: "Edytuj plan" }).click();
  await expect(page.locator('input[data-field="exercise"]').filter({ visible: true }).first()).toHaveValue("Przysiad bez obciążenia");
  await shot(page, "editor", false);
  await page.goto(`/app/silownia?plan=${String(added!.id)}`);
  await expect(page.getByLabel("Plany")).toHaveValue(String(added!.id));
  await page.goto("/app/silownia");
  await expect(page.getByLabel("Plany")).toHaveValue(String(old!.id));
  await expect(page.getByLabel("Plany").locator("option")).toHaveCount(2);
});

test("a failed save says so and leaves nothing behind", async ({ page }) => {
  await seedRunner(page);
  await page.goto(READY);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key.endsWith("strength_prescriptions") && value.length > 10) throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  await start(page).click();
  await expect(page.getByText("Nie udało się zapisać planu. Nic nie zostało dodane.")).toBeVisible();
  await expect(start(page)).toBeEnabled();
  expect(await stored(page, "strength_programs")).toEqual([]);
  expect(await stored(page, "strength_sessions")).toEqual([]);
  await shot(page, "failed-save", false);
});

test("ways in: the editor and an exercise without a plan", async ({ page }) => {
  await seedRunner(page);
  await page.goto("/app/trener/silowy");
  await expect(page.locator(`main a[href="${READY}"]`).first()).toBeVisible();
  await shot(page, "entry-editor-empty", false);
  await page.goto("/app/silownia/cwiczenia/plank");
  await expect(page.locator(`main a[href="${READY}"]`)).toBeVisible();
  await expect(page.getByRole("link", { name: "Napisz plan" })).toBeVisible();
  await shot(page, "entry-exercise", false);
});
