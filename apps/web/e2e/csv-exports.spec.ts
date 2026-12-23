import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { memoryStore } from "@wydolni/data";
import { createRacesRepo } from "@wydolni/data/races";
import { seedPanel } from "./fixtures/panel-seed";

// CSV exports: race results (#2191), the 8-week table (#2178) and the body-data round trip (#2233, #2235, #2240).
// Invented data only. SHOTS=<directory> also saves screenshots.
const VIEWS = [
  { name: "light-390", colorScheme: "light", width: 390 },
  { name: "dark-390", colorScheme: "dark", width: 390 },
  { name: "light-desktop", colorScheme: "light", width: 1280 },
] as const;

async function shot(page: Page, name: string): Promise<void> {
  const dir = process.env.SHOTS;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`) });
}

async function seedRaces(page: Page): Promise<void> {
  const store = memoryStore();
  const races = createRacesRepo(store);
  const done = await races.add({ name: "Dycha nad jeziorem", raceDate: "2026-10-18", distanceKm: 10, priority: "B" });
  await races.setResult(done.id, { officialTimeS: 2905 });
  await races.add({ name: "Wiosenny półmaraton", raceDate: "2099-03-29", distanceKm: 21.0975, priority: "A" });
  const entries: Record<string, string> = {};
  for (const key of (await store.getAllKeys?.()) ?? []) entries[key] = (await store.getItem(key)) ?? "";
  await page.addInitScript((all: Record<string, string>) => {
    for (const [key, value] of Object.entries(all)) window.localStorage.setItem(key, value);
  }, entries);
}

async function saved(page: Page, click: () => Promise<void>): Promise<{ name: string; text: string }> {
  const waiting = page.waitForEvent("download");
  await click();
  const file = await waiting;
  return { name: file.suggestedFilename(), text: readFileSync(await file.path(), "utf8") };
}

for (const view of VIEWS) {
  test(`races, trends and body data as CSV (${view.name})`, async ({ page }) => {
    await page.setViewportSize({ width: view.width, height: 844 });
    await page.emulateMedia({ colorScheme: view.colorScheme });
    await seedPanel(page);
    await seedRaces(page);

    await page.goto("/app/starty");
    const racesButton = page.getByRole("button", { name: "Pobierz wyniki (CSV)" });
    await expect(racesButton).toBeVisible();
    await shot(page, `races-${view.name}`);
    const races = await saved(page, () => racesButton.click());
    expect(races.name).toMatch(/^wydolni-starty-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(races.text).toContain("Dycha nad jeziorem");

    await page.goto("/app/trendy");
    const tableButton = page.getByTestId("week-load-intake").getByRole("button", { name: "Pobierz tabelę (CSV)" });
    await tableButton.scrollIntoViewIfNeeded();
    await shot(page, `trends-table-${view.name}`);
    const table = await saved(page, () => tableButton.click());
    expect(table.name).toMatch(/^wydolni-8-tygodni-\d{4}-\d{2}-\d{2}\.csv$/);

    await page.goto("/app/polaczenia");
    const csv = "data;kroki;gotowość 1–10;nastrój 1–5;energia 1–5\r\n2026-12-01;10500;8;5;3\r\n";
    const line = page.getByText(/^Dni z danymi — .*kroki: 1.*gotowość.*: 1/);
    // On a busy machine the file can be set before the page is interactive, and that change event is lost.
    await expect(async () => {
      await page.getByTestId("wellness-csv-input").setInputFiles({ name: "dane.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
      await expect(line).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
    await line.scrollIntoViewIfNeeded();
    await shot(page, `body-csv-preview-${view.name}`);
    await page.getByRole("button", { name: /^Zapisz 1 dni/ }).click();
    await expect(page.getByText(/Zapisano 1 dni/)).toBeVisible();

    await page.goto("/app/ustawienia");
    const body = page.getByTestId("body-export").getByRole("button");
    await body.scrollIntoViewIfNeeded();
    await shot(page, `settings-exports-${view.name}`);
    const out = await saved(page, () => body.click());
    expect(out.text.split("\r\n").find((l) => l.startsWith("2026-12-01"))).toMatch(/;10500;8;5;3/);
  });
}
