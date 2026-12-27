import { expect } from "@playwright/test";
import { test } from "./fixtures/interactive";

// Ścieżki użytkownika na stronach publicznych — bez logowania i bez sieci.
// Każdy scenariusz biegnie na telefonie (375 px) i na desktopie (1280 px).
const viewports = [
  { name: "telefon", viewport: { width: 375, height: 740 } },
  { name: "desktop", viewport: { width: 1280, height: 800 } },
];

for (const v of viewports) {
  test.describe(`ścieżki użytkownika (${v.name})`, () => {
    test.use({ viewport: v.viewport });

    test("kalkulator tempa: 10 km w 50:00 daje 5:00 /km", async ({ page }) => {
      await page.goto("/kalkulatory/tempo-czas-dystans");
      await page.locator("main select").selectOption({ label: "10 km" });
      await page.getByPlaceholder("np. 49:30").fill("50:00");
      await expect(page.locator("main").getByText(/5:00/).first()).toBeVisible();
    });

    test("kalkulator tempa: niepoprawny czas nie psuje strony (brak NaN ani 4:60)", async ({ page }) => {
      await page.goto("/kalkulatory/tempo-czas-dystans");
      await page.getByPlaceholder("np. 49:30").fill("abc");
      await page.getByPlaceholder("np. 49:30").fill("49:59");
      const text = await page.locator("main").innerText();
      expect(text).not.toMatch(/NaN|Infinity|undefined|\b\d:60\b/);
    });

    test("/tempo: tabela celu, link do szczegółów dystansu działa", async ({ page }) => {
      await page.goto("/tempo");
      await expect(page.getByText("3:00:00").first()).toBeVisible();
      await expect(page.getByText(/4:16\s*\/km/).first()).toBeVisible();
      const link = page.locator('main a[href^="/tempo/"]').first();
      const href = await link.getAttribute("href");
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.locator("h1:visible")).toHaveCount(1);
    });

    test("karta startu: czas docelowy 50:00 na półmaratonie daje tabelę międzyczasów", async ({ page }) => {
      await page.goto("/narzedzia/karta-startu");
      await page.getByLabel("Czas docelowy").fill("50:00");
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByRole("rowheader", { name: "Meta" }).or(page.getByRole("cell", { name: "Meta" }))).toBeVisible();
      await expect(page.getByRole("cell", { name: "50:00" }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Drukuj kartę" })).toBeEnabled();
    });

    test("karta startu: stan w adresie URL — wejście z parametrami odtwarza kartę", async ({ page }) => {
      await page.goto("/narzedzia/karta-startu");
      await page.getByLabel("Czas docelowy").fill("50:00");
      await expect(page.getByRole("table")).toBeVisible();
      await page.getByLabel("Czas docelowy").blur(); // adres synchronizuje się po opuszczeniu pola
      await expect.poll(() => new URL(page.url()).search, { timeout: 5000 }).not.toBe("");
      const url = page.url();
      await page.goto("about:blank");
      await page.goto(url);
      await expect(page.getByLabel("Czas docelowy")).toHaveValue("50:00");
    });

    test("słownik: kotwica pojęcia przewija do hasła", async ({ page }) => {
      await page.goto("/slownik#taper");
      const term = page.locator("#taper");
      await expect(term).toBeAttached();
      await expect(term).toBeInViewport();
    });

    test("blog: lista ładuje się i ma jeden h1; wpis (jeśli są) otwiera się", async ({ page }) => {
      const res = await page.goto("/blog");
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1:visible")).toHaveCount(1);
      const post = page.locator('main a[href^="/blog/"]:not([href$=".xml"])').first();
      if (await post.count()) {
        await post.click();
        await expect(page.locator("h1:visible")).toHaveCount(1);
      }
    });

    test("blog: kanał RSS odpowiada jako XML", async ({ request }) => {
      const res = await request.get("/blog/rss.xml");
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toMatch(/xml/);
      expect(await res.text()).toContain("<rss");
    });

    test("nawigacja z głównej do kalkulatorów i narzędzi", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("h1:visible")).toHaveCount(1);
      const link = page.locator('a[href="/kalkulatory"]:visible').first();
      if (await link.count()) await link.click();
      else {
        await page.getByRole("button", { name: /menu/i }).click();
        await page.locator('a[href="/kalkulatory"]:visible').first().click();
      }
      await expect(page).toHaveURL(/\/kalkulatory$/);
      await expect(page.locator("main a[href^='/kalkulatory/']").first()).toBeVisible();
    });

    test("nieistniejąca strona: 404 z linkiem powrotnym", async ({ page }) => {
      const res = await page.goto("/kalkulatory/nie-ma-takiego");
      expect(res?.status()).toBe(404);
      await expect(page.locator("main a[href]").first()).toBeVisible();
    });
  });
}
