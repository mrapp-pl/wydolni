import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Ścieżki użytkownika na stronach, których nie dotykał żaden inny e2e: sztafeta, kalendarz do druku,
// odznaka, „Pomóż”, „Dla klubów”, powrót po przerwie. Desktop i telefon; bez sieci, kont i sekretów.
const viewports = [
  { name: "telefon", width: 360, height: 740 },
  { name: "desktop", width: 1280, height: 800 },
];

for (const v of viewports) {
  test.describe(`strony narzędziowe (${v.name})`, () => {
    test.use({ viewport: { width: v.width, height: v.height } });

    for (const path of ["/narzedzia/sztafeta", "/narzedzia/kalendarz-biegowy", "/odznaka", "/pomoz", "/dla-klubow", "/plany/powrot-po-przerwie"]) {
      test(`${path}: 200, jeden h1, brak błędów w konsoli i poziomego przewijania`, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        const res = await page.goto(path, { waitUntil: "load" });
        expect(res?.status()).toBe(200);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect(page.locator("main")).toHaveCount(1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        expect(errors, errors.join("\n")).toEqual([]);
      });
    }

    test("sztafeta: dodanie i usunięcie zmiany zmienia liczbę wierszy", async ({ page }) => {
      await page.goto("/narzedzia/sztafeta", { waitUntil: "load" });
      const removes = page.getByRole("button", { name: /^Usuń zmianę \d+$/ });
      const before = await removes.count();
      expect(before).toBeGreaterThanOrEqual(2);
      await page.getByRole("button", { name: "Dodaj zmianę" }).click();
      await expect(removes).toHaveCount(before + 1);
      await removes.last().click();
      await expect(removes).toHaveCount(before);
    });

    test("odznaka: przycisk „Skopiuj kod” jest aktywny i dostępny z klawiatury", async ({ page }) => {
      await page.goto("/odznaka", { waitUntil: "load" });
      const copy = page.getByRole("button", { name: "Skopiuj kod" }).first();
      await expect(copy).toBeEnabled();
      await copy.focus();
      await expect(copy).toBeFocused();
    });
  });
}
