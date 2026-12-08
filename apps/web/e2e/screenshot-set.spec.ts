import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// Zestaw zrzutów kluczowych ekranów (jasny, ciemny, telefon 390 i 320 px) dla zespołu UX i przeglądu PR-ów.
// Opt-in, żeby nie wydłużać CI:  VISUAL_SET=1 pnpm --filter @wydolni/web e2e screenshot-set
// Zrzuty trafiają do apps/web/test-results/visual-set/<ekran>--<wariant>.png (katalog ignorowany przez git);
// do PR-a dołącza się je ręcznie (przed/po). Przy okazji test sprawdza poziome przewijanie (320 i 390 px).
// Bez nowych zależności: tylko @playwright/test.
const SCREENS: { id: string; path: string; menu?: boolean }[] = [
  { id: "home", path: "/" },
  { id: "menu-mobile", path: "/", menu: true },
  { id: "hub-poradniki", path: "/poradniki" },
  { id: "hub-kalkulatory", path: "/kalkulatory" },
  { id: "hub-narzedzia", path: "/narzedzia" },
  { id: "hub-plany", path: "/plany" },
  { id: "hub-starty", path: "/starty" },
  { id: "hub-slownik", path: "/slownik" },
  { id: "app-kalkulatory", path: "/app/kalkulatory" },
  // Panel (local mode, no login): the daily-app screens named in #1130.
  { id: "app-pulpit", path: "/app" },
  { id: "app-plan", path: "/app/plan" },
  { id: "app-dziennik", path: "/app/dziennik" },
  { id: "app-zywienie", path: "/app/zywienie" },
  { id: "app-trendy", path: "/app/trendy" },
  { id: "app-rok", path: "/app/rok" },
  { id: "app-profil", path: "/app/profil" },
  { id: "app-wiecej", path: "/app/wiecej" },
  { id: "guide-sample", path: "/poradniki/jak-zaczac-biegac" },
  { id: "calculator-sample", path: "/kalkulatory/tempo-czas-dystans" },
  { id: "hub-tempo", path: "/tempo" },
  { id: "hub-katalog", path: "/katalog" },
];
const VARIANTS = [
  { id: "light", scheme: "light" as const, width: 1280, height: 800 },
  { id: "dark", scheme: "dark" as const, width: 1280, height: 800 },
  { id: "390", scheme: "light" as const, width: 390, height: 844 },
  { id: "390-dark", scheme: "dark" as const, width: 390, height: 844 },
  // Narrowest supported phone: bottom-nav labels, forms and chips break here first.
  { id: "320", scheme: "light" as const, width: 320, height: 700 },
  { id: "320-dark", scheme: "dark" as const, width: 320, height: 700 },
];
// In local mode (no account) the health-data modules sit behind a consent card, which hid the real Trends / Nutrition /
// Plan screens from every screenshot. Tick the card the way a user would (consent stays on the test device only).
async function grantLocalModuleConsents(page: import("@playwright/test").Page): Promise<void> {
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
const OUT = join(process.cwd(), "test-results", "visual-set");

test.skip(!process.env.VISUAL_SET, "zestaw zrzutów jest opt-in (VISUAL_SET=1)");
test.describe.configure({ mode: "parallel" });

for (const v of VARIANTS) {
  test(`zrzuty: ${v.id}`, async ({ browser }) => {
    test.setTimeout(170_000);
    mkdirSync(OUT, { recursive: true });
    const ctx = await browser.newContext({ colorScheme: v.scheme, viewport: { width: v.width, height: v.height }, baseURL: "http://127.0.0.1:3100" });
    const page = await ctx.newPage();
    const problems: string[] = [];
    for (const s of SCREENS) {
      if (s.menu && v.width > 600) continue; // menu mobilne tylko na telefonie
      const res = await page.goto(s.path, { waitUntil: "load" });
      if (res?.status() !== 200) {
        problems.push(`${s.path}: status ${res?.status()}`);
        continue;
      }
      await page.waitForTimeout(300);
      if (s.path.startsWith("/app")) await grantLocalModuleConsents(page);
      if (s.menu) {
        // Open the "Więcej" sheet of the bottom nav so the screenshot shows the real menu, not just the bar.
        await page.locator("nav[aria-label*='Menu strony na telefonie'] summary").last().click();
        await page.waitForTimeout(300);
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) problems.push(`${s.path} @${v.width}: poziome przewijanie +${overflow}px`);
      // Full-page shots: pin the fixed bottom nav to the page end so it does not float mid-page and hide content.
      if (!s.menu) {
        // Panel screens hydrate after load (consent cards, calendar): let the height settle before pinning the nav,
        // otherwise the bar floats mid-page in the full-page shot (seen on /app/zywienie).
        await page.waitForLoadState("networkidle").catch(() => undefined);
        await page.waitForTimeout(500);
        // Covers the public bottom nav and the panel (/app) bottom nav: any nav fixed to the viewport bottom.
        await page.evaluate(() => {
          for (const nav of document.querySelectorAll<HTMLElement>("nav")) {
            const cs = getComputedStyle(nav);
            if (cs.display === "none" || cs.position !== "fixed" || cs.bottom !== "0px") continue;
            const h = nav.getBoundingClientRect().height;
            nav.style.cssText += `;position:absolute !important;bottom:auto !important;top:${document.documentElement.scrollHeight - h}px !important`;
          }
        });
      }
      // Bottom-nav labels must stay inside their own cell (at 320 px "Aktywności" (now "Dziennik") used to touch "Jedzenie").
      const crowded = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("nav[class*='bottom-0'] ul[class*='grid-cols-'] > li > a, nav[class*='bottom-0'] ul[class*='grid-cols-'] > li > details > summary")]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.textContent?.trim() ?? ""),
      );
      if (crowded.length) problems.push(`${s.path} @${v.width}: bottom-nav labels wider than their cell: ${crowded.join(", ")}`);
      await page.screenshot({ path: join(OUT, `${s.id}--${v.id}.png`), fullPage: !s.menu });
      if (s.id === "home") {
        // stopka osobno (dół strony)
        await page.locator("footer").last().scrollIntoViewIfNeeded();
        await page.locator("footer").last().screenshot({ path: join(OUT, `footer--${v.id}.png`) });
      }
    }
    await ctx.close();
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

test("układ 320 px: brak poziomego przewijania na ekranach zestawu", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 700 }, baseURL: "http://127.0.0.1:3100" });
  const page = await ctx.newPage();
  const problems: string[] = [];
  for (const s of SCREENS) {
    await page.goto(s.path, { waitUntil: "load" });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) problems.push(`${s.path} @320: +${overflow}px`);
  }
  await ctx.close();
  expect(problems, problems.join("\n")).toEqual([]);
});
