import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Ścieżki użytkownika w pozostałych narzędziach publicznych (czasy odcinków, tabliczka tempa, tempo na trasie z GPX,
// torba startowa, stoper interwałów). Bez logowania, sieci i sekretów; plik GPX powstaje w pamięci testu.
// Każdy scenariusz biegnie na telefonie (375 px) i na desktopie (1280 px).
const viewports = [
  { name: "telefon", viewport: { width: 375, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];
const BAD_TEXT = /NaN|Infinity|undefined|\b\d:60\b/;

/** Prosta trasa ~2 km z wysokością (kilka punktów co ~250 m), bez pliku w repozytorium. */
function gpx(): string {
  const pts = Array.from({ length: 9 }, (_, i) => {
    const lat = 52.2297 + i * 0.00225; // ≈ 250 m na krok
    return `<trkpt lat="${lat.toFixed(5)}" lon="21.01220"><ele>${100 + (i % 3) * 5}</ele></trkpt>`;
  }).join("");
  return `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${pts}</trkseg></trk></gpx>`;
}

for (const v of viewports) {
  test.describe(`narzędzia (${v.name})`, () => {
    test.use({ viewport: v.viewport });

    test("/narzedzia/czasy-odcinkow: zmiana tempa przelicza tabelę (4:00 → 400 m = 1:36)", async ({ page }) => {
      await page.goto("/narzedzia/czasy-odcinkow");
      const pace = page.getByLabel("Tempo (min/km)");
      await expect(pace).toHaveValue("4:30");
      await pace.fill("4:00");
      await expect(page.getByRole("row", { name: /400 m.*1:36/ })).toBeVisible();
      await expect(page.getByRole("row", { name: /1000 m.*4:00/ })).toBeVisible();
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });

    test("/narzedzia/czasy-odcinkow: bzdurne tempo nie psuje strony", async ({ page }) => {
      await page.goto("/narzedzia/czasy-odcinkow");
      const pace = page.getByLabel("Tempo (min/km)");
      for (const bad of ["xyz", "0:00", "99:99", "-3:00", ""]) await pace.fill(bad);
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("/narzedzia/tabliczka-tempa: 10 km w 50:00 daje tabliczkę z metą 50:00", async ({ page }) => {
      await page.goto("/narzedzia/tabliczka-tempa");
      await page.getByLabel("Dystans").selectOption({ label: "10 km" });
      await page.getByLabel("Czas docelowy", { exact: true }).fill("50:00");
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByRole("table").first()).toContainText("50:00");
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });

    test("/narzedzia/tabliczka-tempa: zmiana dystansu na maraton nie zostawia starej tabeli", async ({ page }) => {
      await page.goto("/narzedzia/tabliczka-tempa");
      await page.getByLabel("Czas docelowy", { exact: true }).fill("3:30:00");
      await page.getByLabel("Dystans").selectOption({ label: "Maraton" });
      await expect(page.getByRole("table").first()).toContainText("3:30:00");
      await page.getByLabel("Czas docelowy", { exact: true }).fill("0:00");
      await page.getByLabel("Czas docelowy", { exact: true }).fill("xyz");
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });

    test("/narzedzia/tempo-na-trasie: plik GPX + czas celu → tempo km po km, zły plik → komunikat", async ({ page }) => {
      await page.goto("/narzedzia/tempo-na-trasie");
      await page.getByLabel("Czas docelowy", { exact: true }).fill("10:00");
      await page.locator('input[type=file]').setInputFiles({ name: "trasa.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx()) });
      await expect(page.getByRole("table")).toBeVisible();
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await page.locator("label", { hasText: /Negative split/ }).click();
      await expect(page.getByRole("radio", { name: /Negative split/ })).toBeChecked();
      await expect(page.getByRole("table")).toBeVisible();

      await page.locator('input[type=file]').setInputFiles({ name: "zly.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from("to nie jest XML") });
      await expect(page.getByRole("table")).toHaveCount(0);
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("/narzedzia/torba-startowa: odhaczenie zwiększa licznik i przeżywa przeładowanie, „Wyczyść” zeruje", async ({ page }) => {
      await page.goto("/narzedzia/torba-startowa");
      await expect(page.getByText(/Zrobione: 0 z \d+/)).toBeVisible();
      await page.getByRole("checkbox").first().check();
      await expect(page.getByText(/Zrobione: 1 z \d+/)).toBeVisible();
      await page.reload();
      await expect(page.getByRole("checkbox").first()).toBeChecked();
      await expect(page.getByText(/Zrobione: 1 z \d+/)).toBeVisible();
      await page.getByRole("button", { name: "Wyczyść odhaczenia" }).click();
      await expect(page.getByText(/Zrobione: 0 z \d+/)).toBeVisible();
    });

    test("/narzedzia/torba-startowa: zmiana dystansu i pogody zmienia listę bez błędów", async ({ page }) => {
      await page.goto("/narzedzia/torba-startowa");
      const before = await page.getByRole("checkbox").count();
      await page.getByLabel("Dystans").selectOption({ label: "Maraton" });
      await page.getByLabel("Pogoda na starcie").selectOption({ label: "Upał" });
      expect(await page.getByRole("checkbox").count()).toBeGreaterThanOrEqual(before);
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });

    test("/narzedzia/stoper-interwalow: Start rusza stoper, Od nowa wraca do rozgrzewki", async ({ page }) => {
      await page.goto("/narzedzia/stoper-interwalow");
      await page.getByRole("button", { name: "Start" }).click();
      await expect(page.getByRole("button", { name: /Stop|Pauza|Wstrzymaj/i })).toBeVisible();
      await page.waitForTimeout(1200);
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
      await page.getByRole("button", { name: "Od nowa" }).click();
      await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
      await page.getByLabel("Szablon").selectOption({ index: 1 });
      expect(await page.locator("main").innerText()).not.toMatch(BAD_TEXT);
    });
  });
}
