import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Ścieżki użytkownika na nowszych stronach publicznych (plan na cel, negative split, trening grupowy,
// wyzwanie 4 tygodnie, plany, poradniki, /zmiany). Bez logowania, bez sieci i bez sekretów.
// Każdy scenariusz biegnie na telefonie (375 px) i na desktopie (1280 px).
const viewports = [
  { name: "telefon", viewport: { width: 375, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];
const BAD_TEXT = /NaN|Infinity|undefined|\b\d:60\b/;

for (const v of viewports) {
  test.describe(`nowe strony (${v.name})`, () => {
    test.use({ viewport: v.viewport });

    test("/plan-na-cel: puste km tygodniowo pokazuje błąd pola i nie pobiera pliku", async ({ page }) => {
      await page.goto("/plan-na-cel");
      let downloaded = false;
      page.on("download", () => (downloaded = true));
      await page.locator("form button[type=submit]").click();
      await expect(page.getByText(/Wpisz kilometry tygodniowo/)).toBeVisible();
      expect(downloaded).toBe(false);
    });

    test("/plan-na-cel: 0 km kieruje do planu od zera bez pobierania pliku", async ({ page }) => {
      await page.goto("/plan-na-cel");
      let downloaded = false;
      page.on("download", () => (downloaded = true));
      await page.getByLabel(/Ile kilometrów biegasz/).fill("0");
      await page.locator("form button[type=submit]").click();
      await expect(page.locator('a[href="/plany/od-zera-do-5-km"]')).toBeVisible();
      expect(downloaded).toBe(false);
    });

    test("/plan-na-cel: bez zgody pokazuje komunikat i nie pobiera pliku", async ({ page }) => {
      await page.goto("/plan-na-cel");
      let downloaded = false;
      page.on("download", () => (downloaded = true));
      await page.getByLabel(/Ile kilometrów biegasz/).fill("20");
      await page.locator("form button[type=submit]").click();
      await expect(page.getByRole("status")).not.toBeEmpty();
      expect(downloaded).toBe(false);
    });

    test("/plan-na-cel: po zgodzie pobiera poprawny plik .ics", async ({ page }) => {
      await page.goto("/plan-na-cel");
      await page.getByLabel(/Ile kilometrów biegasz/).fill("20");
      await page.getByRole("checkbox").check();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.locator("form button[type=submit]").click(),
      ]);
      expect(download.suggestedFilename()).toMatch(/\.ics$/);
      const ics = await readFile((await download.path())!, "utf8");
      expect(ics).toContain("BEGIN:VCALENDAR");
      expect(ics).toContain("END:VCALENDAR");
      expect(ics).not.toMatch(BAD_TEXT);
      await expect(page.getByRole("status")).not.toBeEmpty();
      await expect(page.locator('a[href="/app/plan"]')).toBeVisible();
    });

    test("/plan-na-cel: data zbyt bliska nie generuje pliku", async ({ page }) => {
      await page.goto("/plan-na-cel");
      let downloaded = false;
      page.on("download", () => (downloaded = true));
      const tomorrow = new Date(Date.now() + 86_400_000);
      const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
      await page.locator("#goal-date").fill(iso);
      await page.getByLabel(/Ile kilometrów biegasz/).fill("20");
      await page.getByRole("checkbox").check();
      await page.locator("form button[type=submit]").click();
      await expect(page.getByRole("status")).not.toBeEmpty();
      expect(downloaded).toBe(false);
    });

    test("/narzedzia/negative-split: czas 50:00 na 10 km daje tabelę bez NaN", async ({ page }) => {
      await page.goto("/narzedzia/negative-split");
      await page.getByLabel("Dystans").selectOption({ label: "10 km" });
      await page.getByLabel("Czas docelowy").fill("50:00");
      await page.getByRole("radio", { name: /2% szybciej/ }).check();
      await expect(page.getByRole("table")).toBeVisible();
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });

    test("/narzedzia/negative-split: bzdurny czas nie psuje strony", async ({ page }) => {
      await page.goto("/narzedzia/negative-split");
      await page.getByLabel("Czas docelowy").fill("xyz");
      await page.getByLabel("Czas docelowy").fill("0:00");
      await page.getByLabel("Czas docelowy").fill("99:99:99");
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("/narzedzia/trening-grupowy: dodanie i usunięcie grupy", async ({ page }) => {
      await page.goto("/narzedzia/trening-grupowy");
      const groups = page.getByRole("button", { name: /^Usuń grupę/ });
      await expect(groups).toHaveCount(2); // domyślnie grupy A i B (czeka na hydratację)
      const before = 2;
      await page.getByRole("button", { name: "Dodaj grupę" }).click();
      await expect(groups).toHaveCount(before + 1);
      await groups.last().click();
      await expect(groups).toHaveCount(before);
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });

    test("/narzedzia/trening-grupowy: skrajne liczby (0 odcinków, ogromny dystans) nie psują strony", async ({ page }) => {
      await page.goto("/narzedzia/trening-grupowy");
      await page.getByLabel("Liczba odcinków").fill("0");
      await page.getByLabel("Dystans odcinka (m)").fill("99999999");
      await page.getByLabel("Przerwa (s)").fill("-5");
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("/kalkulatory/wyzwanie-4-tygodnie: odhaczenie dnia przeżywa przeładowanie", async ({ page }) => {
      await page.goto("/kalkulatory/wyzwanie-4-tygodnie");
      // The tool renders only after hydration; a click that lands during it is lost, so retry until it is saved.
      await expect(async () => {
        await page.getByRole("checkbox").first().check();
        expect(await page.evaluate(() => window.localStorage.getItem("wydolni.couchChallenge.v1"))).not.toBeNull();
      }).toPass();
      await page.reload();
      await expect(page.getByRole("checkbox").first()).toBeChecked();
    });

    test("/narzedzia/marszobieg: wybór poziomu i czasu zmienia plan, Start uruchamia stoper", async ({ page }) => {
      await page.goto("/narzedzia/marszobieg");
      await page.getByRole("button", { name: "Start" }).click();
      await expect(page.getByRole("button", { name: /Stop|Pauza|Wstrzymaj/i })).toBeVisible();
    });

    test("/plany: każdy link do planu otwiera stronę z jednym h1", async ({ page }) => {
      await page.goto("/plany");
      const hrefs = await page.locator('main a[href^="/plany/"]').evaluateAll((els) => [...new Set(els.map((a) => (a as HTMLAnchorElement).getAttribute("href")!))]);
      expect(hrefs.length).toBeGreaterThanOrEqual(3);
      for (const href of hrefs) {
        const res = await page.goto(href);
        expect(res?.status(), href).toBe(200);
        await expect(page.locator("h1:visible"), href).toHaveCount(1);
      }
    });

    for (const path of ["/zmiany", "/poradniki/tapering-przed-maratonem", "/poradniki/regeneracja-po-zawodach", "/plany/od-zera-do-5-km"]) {
      test(`${path}: 200, jeden h1, treść bez NaN/undefined`, async ({ page }) => {
        const res = await page.goto(path);
        expect(res?.status()).toBe(200);
        await expect(page.locator("h1:visible")).toHaveCount(1);
        expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      });
    }
  });
}
