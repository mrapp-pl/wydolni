import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/interactive";

// axe-core i klawiatura w STANACH interaktywnych (po wpisaniu danych, po błędzie walidacji, po dodaniu wiersza) —
// a11y.spec.ts sprawdza tylko stan początkowy stron. Bez sieci i bez kont.
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

async function violations(page: Page): Promise<string[]> {
  // Poczekaj na koniec przejść CSS — axe w trakcie animacji liczy kontrast z półprzezroczystych kolorów (fałszywe alarmy).
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
  await page.mouse.move(0, 0); // stan hover sprawdza osobny test (poniżej)
  await page.waitForTimeout(400);
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    type V = { id: string; impact: string | null; nodes: { target: unknown[] }[] };
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: V[] }> } }).axe;
    const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return res.violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" ; ")}`);
  });
}

const variants = [
  { name: "telefon jasny", viewport: { width: 375, height: 740 }, colorScheme: "light" as const },
  { name: "desktop ciemny", viewport: { width: 1280, height: 800 }, colorScheme: "dark" as const },
];

for (const v of variants) {
  test.describe(`axe w stanach interaktywnych (${v.name})`, () => {
    test.use({ viewport: v.viewport, colorScheme: v.colorScheme });

    test("kalkulator tempa po wpisaniu wyniku i po błędnym czasie", async ({ page }) => {
      await page.goto("/kalkulatory/tempo-czas-dystans");
      await page.locator("main select").selectOption({ label: "10 km" });
      await page.getByPlaceholder("np. 49:30").fill("50:00");
      await expect(page.locator("main").getByText(/5:00/).first()).toBeVisible();
      expect(await violations(page), "po wyniku").toEqual([]);
      await page.getByPlaceholder("np. 49:30").fill("abc");
      expect(await violations(page), "po błędnym czasie").toEqual([]);
    });

    test("karta startu z tabelą międzyczasów", async ({ page }) => {
      await page.goto("/narzedzia/karta-startu");
      await page.getByLabel("Czas docelowy", { exact: true }).fill("50:00");
      await expect(page.getByRole("table")).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("negative split z wynikiem", async ({ page }) => {
      await page.goto("/narzedzia/negative-split");
      await page.getByLabel("Dystans").selectOption({ label: "10 km" });
      await page.getByLabel("Czas docelowy", { exact: true }).fill("50:00");
      await expect(page.getByRole("table")).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("czasy odcinków po zmianie tempa", async ({ page }) => {
      await page.goto("/narzedzia/czasy-odcinkow");
      await page.getByLabel("Tempo (min/km)").fill("4:00");
      await expect(page.getByRole("row", { name: /400 m.*1:36/ })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("tabliczka tempa z wynikiem", async ({ page }) => {
      await page.goto("/narzedzia/tabliczka-tempa");
      await page.getByLabel("Dystans").selectOption({ label: "10 km" });
      await page.getByLabel("Czas docelowy", { exact: true }).fill("50:00");
      await expect(page.getByRole("table").first()).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("tempo na trasie po wczytaniu GPX", async ({ page }) => {
      await page.goto("/narzedzia/tempo-na-trasie");
      await page.getByLabel("Czas docelowy", { exact: true }).fill("10:00");
      const pts = Array.from({ length: 9 }, (_, i) => `<trkpt lat="${(52.2297 + i * 0.00225).toFixed(5)}" lon="21.0122"><ele>${100 + (i % 3) * 5}</ele></trkpt>`).join("");
      const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="t" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${pts}</trkseg></trk></gpx>`;
      await page.locator("input[type=file]").setInputFiles({ name: "trasa.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
      await expect(page.getByRole("table")).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("torba startowa po odhaczeniu pozycji", async ({ page }) => {
      await page.goto("/narzedzia/torba-startowa");
      await page.getByRole("checkbox").first().check();
      await expect(page.getByText(/Zrobione: 1 z \d+/)).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("stoper interwałów w trakcie odliczania", async ({ page }) => {
      await page.goto("/narzedzia/stoper-interwalow");
      await page.getByRole("button", { name: "Start" }).click();
      await expect(page.getByRole("button", { name: /Stop|Pauza|Wstrzymaj/i })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("trening grupowy po dodaniu grupy", async ({ page }) => {
      await page.goto("/narzedzia/trening-grupowy");
      await page.getByRole("button", { name: "Dodaj grupę" }).click();
      expect(await violations(page)).toEqual([]);
    });

    test("plan na cel: komunikat o braku zgody", async ({ page }) => {
      await page.goto("/plan-na-cel");
      await page.getByLabel(/Ile kilometrów biegasz/).fill("20");
      await page.locator("form button[type=submit]").click();
      await expect(page.getByRole("status")).not.toBeEmpty();
      expect(await violations(page)).toEqual([]);
    });

    test("plan na cel: błąd pustego pola km tygodniowo", async ({ page }) => {
      await page.goto("/plan-na-cel");
      await page.locator("form button[type=submit]").click();
      await expect(page.getByText(/Wpisz kilometry tygodniowo/)).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test("wyzwanie 4 tygodnie z odhaczonym dniem", async ({ page }) => {
      await page.goto("/kalkulatory/wyzwanie-4-tygodnie");
      await page.getByRole("checkbox").first().check();
      expect(await violations(page)).toEqual([]);
    });

    test("marszobieg po uruchomieniu stopera", async ({ page }) => {
      await page.goto("/narzedzia/marszobieg");
      await page.getByRole("button", { name: "Start" }).click();
      expect(await violations(page)).toEqual([]);
    });

    test("menu nawigacji otwarte (telefon) / strona główna (desktop)", async ({ page }) => {
      await page.goto("/");
      const menu = page.getByRole("button", { name: /menu/i });
      if (await menu.isVisible()) {
        await menu.click();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
      }
      expect(await violations(page)).toEqual([]);
    });
  });
}

test("główny przycisk (jasny motyw) pod kursorem nadal ma kontrast 4,5:1", async ({ page }) => {
  // Naprawione w #643 (hover ciemnieje zamiast opacity) — test pilnuje, żeby kontrast pod kursorem nie spadł.
  const ctx = await page.context().browser()!.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: "light", baseURL: "http://127.0.0.1:3100" });
  const p = await ctx.newPage();
  await p.goto("/narzedzia/marszobieg");
  await p.getByRole("button", { name: "Start" }).hover();
  await p.waitForTimeout(700);
  await p.evaluate(axeSource);
  const found = await p.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: unknown[] }> } }).axe;
    return (await axe.run(document, { runOnly: ["color-contrast"] })).violations.length;
  });
  await ctx.close();
  expect(found).toBe(0);
});

test.describe("klawiatura", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("pierwszy Tab wskazuje link „Przejdź do treści” i Enter przenosi do #tresc", async ({ page }) => {
    await page.goto("/kalkulatory");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Przejdź do treści" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#tresc$/);
    await expect(page.locator("#tresc")).toBeAttached();
  });

  test("fokus jest widoczny (kontur lub cień) na polach i przyciskach kalkulatora", async ({ page }) => {
    await page.goto("/narzedzia/trening-grupowy");
    const targets = page.locator("main input:visible, main select:visible, main button:visible");
    await expect(targets.first()).toBeVisible(); // czeka na hydratację
    const n = Math.min(await targets.count(), 8);
    expect(n).toBeGreaterThan(2);
    const problems: string[] = [];
    for (let i = 0; i < n; i++) {
      const el = targets.nth(i);
      await el.focus();
      const hasRing = await el.evaluate((node) => {
        const s = getComputedStyle(node);
        const outline = s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
        const shadow = s.boxShadow !== "none" && s.boxShadow !== "";
        const border = s.borderTopColor !== "rgba(0, 0, 0, 0)";
        return outline || shadow || border;
      });
      if (!hasRing) problems.push(`element #${i} (${await el.evaluate((e) => e.tagName)}) bez widocznego fokusu`);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("Escape zamyka otwarte menu telefonu i fokus wraca na przycisk", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 740 }, baseURL: "http://127.0.0.1:3100" });
    const page = await ctx.newPage();
    await page.goto("/");
    const menu = page.getByRole("button", { name: /menu/i });
    if (await menu.isVisible()) {
      await menu.click();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await page.keyboard.press("Escape");
      await expect(menu).toHaveAttribute("aria-expanded", "false");
    }
    await ctx.close();
  });
});
