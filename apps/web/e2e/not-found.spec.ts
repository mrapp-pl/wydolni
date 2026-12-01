import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// 404 nieistniejących podstron sekcji dynamicznych, noindex, axe na 404 i /offline oraz /app/* bez logowania.
// Bez sieci, kont i sekretów. Sam status 404 sprawdza też routes.spec.ts — tu dochodzi treść, noindex i a11y.
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

type Violation = { id: string; impact: string | null; nodes: { target: unknown[] }[] };

async function runAxe(page: Page): Promise<string[]> {
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: Violation[] }> } }).axe;
    const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return res.violations;
  });
  return violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => String(n.target.join(" "))).join(" ; ")}`);
}

const sections = ["blog", "slownik", "tempo", "plany", "narzedzia", "kalkulatory", "poradniki"];

for (const section of sections) {
  test(`/${section}/nie-ma-takiego: 404 z komunikatem, linkiem powrotnym i noindex`, async ({ page }) => {
    const res = await page.goto(`/${section}/nie-ma-takiego`);
    expect(res?.status()).toBe(404);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("main").locator('a[href="/"]')).toBeVisible();
    await expect(page.getByRole("main").locator('a[href="/kalkulatory"]')).toBeVisible();
    // Next potrafi zdublować meta robots (layout + not-found) — każda kopia musi być noindex.
    const robots = await page.locator('meta[name="robots"]').evaluateAll((els) => els.map((el) => el.getAttribute("content") ?? ""));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toContain("noindex");
  });
}

const viewports = [
  { name: "telefon", viewport: { width: 375, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];

for (const v of viewports) {
  for (const path of ["/blog/nie-ma-takiego", "/ta-strona-nie-istnieje", "/offline"]) {
    test(`axe WCAG A/AA: ${path} (${v.name})`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: v.viewport, baseURL: "http://127.0.0.1:3100" });
      const page = await context.newPage();
      const res = await page.goto(path, { waitUntil: "load" });
      expect(res?.status()).toBe(path === "/offline" ? 200 : 404);
      const problems = await runAxe(page);
      await context.close();
      expect(problems, problems.join("\n")).toEqual([]);
    });
  }
}

test("/offline odpowiada 200 i ma jeden nagłówek h1", async ({ page }) => {
  const res = await page.goto("/offline");
  expect(res?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveCount(1);
});

// Panel działa lokalnie bez konta (AccountGate tylko proponuje logowanie) — wymagamy braku 5xx i działającego ekranu.
for (const path of ["/app", "/app/profil", "/app/plan", "/app/dziennik", "/app/cele"]) {
  test(`${path} bez logowania: brak 5xx i działający ekran (nie strona błędu)`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://127.0.0.1:3100" });
    const page = await context.newPage();
    const res = await page.goto(path, { waitUntil: "load" });
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/Application error|Internal Server Error/i);
    await context.close();
  });
}
