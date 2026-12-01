import { expect, test } from "@playwright/test";

/** Ścieżki z jednego źródła — mapy strony (/sitemap.xml). Wszystkie to strony publiczne. */
async function sitemapPaths(request: import("@playwright/test").APIRequestContext): Promise<string[]> {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
  expect(paths.length).toBeGreaterThan(10);
  return [...new Set(paths)];
}

test("strony publiczne z sitemap: 200, tytuł, h1, bez błędów konsoli i bez poziomego przewijania (360 px)", async ({ page, request }) => {
  test.setTimeout(300_000);
  const paths = await sitemapPaths(request);
  const problems: string[] = [];
  for (const path of paths) {
    const errors: string[] = [];
    const onConsole = (msg: import("@playwright/test").ConsoleMessage) => {
      if (msg.type() === "error") errors.push(msg.text());
    };
    page.on("console", onConsole);
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path, { waitUntil: "load" });
    page.off("console", onConsole);
    if (res?.status() !== 200) problems.push(`${path}: status ${res?.status()}`);
    if (!(await page.title()).trim()) problems.push(`${path}: pusty <title>`);
    if ((await page.locator("h1").count()) < 1) problems.push(`${path}: brak <h1>`);
    if (errors.length > 0) problems.push(`${path}: console.error: ${errors.join(" | ")}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 0) problems.push(`${path}: poziome przewijanie o ${overflow} px`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("nieistniejąca strona zwraca 404 z czytelnym komunikatem", async ({ page }) => {
  const res = await page.goto("/ta-strona-nie-istnieje");
  expect(res?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveCount(1);
});
