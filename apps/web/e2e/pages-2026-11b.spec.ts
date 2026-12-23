import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// /dla-klubow oraz kalkulatory „Czas netto a brutto” i „Tempo na krótkich dystansach”.
// Bez logowania, sieci i sekretów. Telefon (375 px) i desktop (1280 px).
const viewports = [
  { name: "telefon", viewport: { width: 375, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];
const BAD_TEXT = /NaN|Infinity|undefined|\b\d:60\b/;

for (const v of viewports) {
  test.describe(`strony 2026-11b (${v.name})`, () => {
    test.use({ viewport: v.viewport });

    for (const path of ["/dla-klubow", "/kalkulatory/czas-netto-brutto", "/kalkulatory/tempo-na-krotkich-dystansach"]) {
      test(`${path}: 200, jeden h1, canonical, bez NaN i bez poziomego przewijania`, async ({ page }) => {
        const res = await page.goto(path);
        expect(res?.status()).toBe(200);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain(path);
        expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
      });
    }

    test("/dla-klubow: linki do narzędzi działają, JSON-LD zawiera FAQ", async ({ page, request }) => {
      await page.goto("/dla-klubow");
      const hrefs = await page.locator("main a[href^='/']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href") ?? ""))]);
      expect(hrefs).toEqual(expect.arrayContaining(["/narzedzia/tabliczka-tempa", "/narzedzia/trening-grupowy", "/tabela-tempa/10-km"]));
      for (const h of hrefs) expect((await request.get(h)).status(), h).toBeLessThan(400);
      const ld = await page.locator('script[type="application/ld+json"]').allInnerTexts();
      expect(ld.join("")).toContain("FAQPage");
    });

    test("/kalkulatory/czas-netto-brutto: 50:00 brutto i 45 s opóźnienia = 49:15", async ({ page }) => {
      await page.goto("/kalkulatory/czas-netto-brutto");
      await page.getByLabel("Czas oficjalny (brutto)").fill("50:00");
      await page.getByLabel("Opóźnienie przekroczenia linii (s)").fill("45");
      await expect(page.locator("main")).toContainText("49:15");
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });

    test("/kalkulatory/czas-netto-brutto: bzdurne dane nie psują strony", async ({ page }) => {
      await page.goto("/kalkulatory/czas-netto-brutto");
      const gross = page.getByLabel("Czas oficjalny (brutto)");
      const delay = page.getByLabel("Opóźnienie przekroczenia linii (s)");
      await gross.fill("10:00");
      for (const bad of ["xyz", "-5", "99999", "700", ""]) await delay.fill(bad);
      for (const bad of ["abc", "0:00", "99:99:99", ""]) await gross.fill(bad);
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("/kalkulatory/tempo-na-krotkich-dystansach: czas 4:00 na 1000 m = tempo 4:00, tabela czasów", async ({ page }) => {
      await page.goto("/kalkulatory/tempo-na-krotkich-dystansach");
      const main = page.locator("main");
      // A value typed before hydration is lost, so clear and type again until the result table shows.
      await expect(async () => {
        const field = page.getByLabel("Czas", { exact: true });
        await field.fill(""); // re-typing the same value would not fire a change event
        await field.fill("4:00");
        await expect(main).toContainText(/1500 m\s*6:00/, { timeout: 1000 });
      }).toPass();
      await expect(main).toContainText(/1 mila\s*6:26/);
      await expect(main).toContainText(/3000 m\s*12:00/);
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });
  });
}
