import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Nowsze strony publiczne (/starty, /plany/maraton, tabele, kalkulator prędkości pionowej, RSS zmian).
// Bez logowania, sieci i sekretów. Telefon (375 px) i desktop (1280 px): jeden h1, brak poziomego przewijania,
// brak NaN/undefined/„4:60” w treści.
const viewports = [
  { name: "telefon", viewport: { width: 375, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];
const BAD_TEXT = /NaN|Infinity|undefined|\b\d:60\b/;
const PAGES = ["/starty", "/plany/maraton", "/tabela-tempa/10-km", "/tabela-przeliczen-wynikow", "/kalkulatory/predkosc-pionowa"];

for (const v of viewports) {
  test.describe(`strony 2026-11 (${v.name})`, () => {
    test.use({ viewport: v.viewport });

    for (const path of PAGES) {
      test(`${path}: 200, jeden h1, bez NaN i bez poziomego przewijania`, async ({ page }) => {
        const res = await page.goto(path);
        expect(res?.status()).toBe(200);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(1);
      });
    }

    test("/starty: pusty katalog jest noindex", async ({ page }) => {
      await page.goto("/starty");
      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      expect(robots).toMatch(/noindex/);
    });

    test("/plany/maraton: tabela planu ma nagłówki i wiersze", async ({ page }) => {
      await page.goto("/plany/maraton");
      const table = page.getByRole("table").first();
      await expect(table).toBeVisible();
      expect(await table.getByRole("row").count()).toBeGreaterThan(4);
      await expect(table.getByRole("columnheader").first()).toBeVisible();
    });

    test("/kalkulatory/predkosc-pionowa: wpisane wartości dają wynik bez NaN, bzdury nie psują strony", async ({ page }) => {
      await page.goto("/kalkulatory/predkosc-pionowa");
      const inputs = page.locator("main input:visible");
      expect(await inputs.count()).toBeGreaterThanOrEqual(2);
      await inputs.nth(0).fill("600");
      await inputs.nth(1).fill("45:00");
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await inputs.nth(0).fill("-5");
      await inputs.nth(1).fill("xyz");
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("/zmiany/rss.xml: poprawny RSS z kanonicznymi adresami", async ({ request }) => {
      const res = await request.get("/zmiany/rss.xml");
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toMatch(/xml/);
      const xml = await res.text();
      expect(xml).toContain("<rss");
      const links = [...xml.matchAll(/<link>([^<]+)<\/link>/g)].map((m) => m[1]!);
      expect(links.length).toBeGreaterThan(0);
      for (const l of links) expect(l).toMatch(/^https:\/\/www\.wydolni\.pl\//);
    });
  });
}
