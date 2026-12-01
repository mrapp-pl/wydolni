import { expect, test, type APIRequestContext } from "@playwright/test";

/** Ścieżki z mapy strony — jedno źródło prawdy o stronach publicznych. */
async function sitemapPaths(request: APIRequestContext): Promise<string[]> {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  return [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
}

test("żaden wewnętrzny link ze stron z sitemap nie prowadzi do błędu ani do 404", async ({ page, request }) => {
  test.setTimeout(300_000);
  const paths = await sitemapPaths(request);
  const origin = "http://127.0.0.1:3100";
  // cel (bez #hash i ?query) → pierwsza strona, na której go znaleziono
  const targets = new Map<string, string>();
  for (const path of paths) {
    await page.goto(path, { waitUntil: "load" });
    const hrefs = await page.locator("a[href]").evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin !== origin) continue; // linki zewnętrzne poza zakresem (CI bez sieci)
      if (!targets.has(url.pathname)) targets.set(url.pathname, path);
    }
  }
  expect(targets.size).toBeGreaterThan(paths.length / 2);

  const problems: string[] = [];
  for (const [target, from] of targets) {
    const res = await request.get(target, { maxRedirects: 5 });
    if (res.status() >= 400) problems.push(`${from} → ${target}: status ${res.status()}`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("kotwice #id z linków wewnętrznych istnieją na stronie docelowej", async ({ page, request }) => {
  test.setTimeout(300_000);
  const paths = await sitemapPaths(request);
  const wanted = new Map<string, Set<string>>(); // ścieżka docelowa → identyfikatory
  for (const path of paths) {
    await page.goto(path, { waitUntil: "load" });
    const hrefs = await page.locator("a[href]").evaluateAll((els) => els.map((a) => (a as HTMLAnchorElement).href));
    for (const href of hrefs) {
      const url = new URL(href);
      if (url.origin !== "http://127.0.0.1:3100" || url.hash.length < 2) continue;
      const set = wanted.get(url.pathname) ?? new Set<string>();
      set.add(decodeURIComponent(url.hash.slice(1)));
      wanted.set(url.pathname, set);
    }
  }
  const problems: string[] = [];
  for (const [target, ids] of wanted) {
    const res = await request.get(target);
    if (res.status() !== 200) continue; // status sprawdza pierwszy test
    const html = await res.text();
    for (const id of ids) {
      if (!html.includes(`id="${id}"`) && !html.includes(`name="${id}"`)) problems.push(`${target}#${id}: brak elementu o tym id`);
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("każda strona z sitemap ma canonical wskazujący na siebie i nie jest noindex", async ({ request }) => {
  test.setTimeout(120_000);
  const paths = await sitemapPaths(request);
  const problems: string[] = [];
  for (const path of paths) {
    const html = await (await request.get(path)).text();
    if (/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html)) problems.push(`${path}: noindex mimo obecności w sitemap`);
    const canonical = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i)?.[1];
    if (!canonical) problems.push(`${path}: brak canonical`);
    else if (new URL(canonical).pathname.replace(/\/$/, "") !== path.replace(/\/$/, "")) problems.push(`${path}: canonical → ${canonical}`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});
