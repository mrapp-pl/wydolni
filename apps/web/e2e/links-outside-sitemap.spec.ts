import { expect, test } from "@playwright/test";

// Linki wewnętrzne ze stron spoza sitemap (logowanie, strony prawne, offline, narzędzia do druku) — links.spec.ts
// sprawdza tylko strony z mapy. Żaden link nie może prowadzić do błędu ani do 404. Bez sieci i sekretów.
const pages = ["/logowanie", "/logowanie/reset", "/rejestracja", "/witaj", "/offline", "/regulamin", "/prywatnosc", "/zasady-spolecznosci", "/zastrzezenia", "/postanowienie", "/odznaka", "/pomoz", "/dla-klubow"];

test("linki wewnętrzne ze stron spoza sitemap nie prowadzą do błędu", async ({ page, request }) => {
  test.setTimeout(120_000);
  const origin = "http://127.0.0.1:3100";
  const targets = new Map<string, string>();
  for (const path of pages) {
    const res = await page.goto(path, { waitUntil: "load" });
    expect(res?.status(), path).toBe(200);
    const hrefs = await page.locator("a[href]").evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin === origin && !targets.has(url.pathname)) targets.set(url.pathname, path);
    }
  }
  expect(targets.size).toBeGreaterThan(5);
  const problems: string[] = [];
  for (const [target, from] of targets) {
    const res = await request.get(target, { maxRedirects: 5 });
    if (res.status() >= 400) problems.push(`${from} → ${target}: status ${res.status()}`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("stopka i nagłówek na stronach spoza sitemap mają linki do regulaminu i prywatności", async ({ page }) => {
  for (const path of ["/logowanie", "/rejestracja", "/dla-klubow"]) {
    await page.goto(path, { waitUntil: "load" });
    await expect(page.locator('a[href="/regulamin"]').first(), path).toHaveCount(1);
    await expect(page.locator('a[href="/prywatnosc"]').first(), path).toHaveCount(1);
  }
});
