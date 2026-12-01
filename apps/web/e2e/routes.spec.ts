import { expect, test, type APIRequestContext } from "@playwright/test";

// Kontrakty routingu i mapy strony — bez sieci, kont i sekretów (patrz też links.spec.ts i smoke.spec.ts).

async function sitemapUrls(request: APIRequestContext): Promise<string[]> {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
}

test("sitemap: adresy są unikalne, kanoniczne (https://www.wydolni.pl), bez /app i bez ukośnika na końcu", async ({ request }) => {
  const urls = await sitemapUrls(request);
  const dup = urls.filter((u, i) => urls.indexOf(u) !== i);
  expect(dup, `duplikaty: ${dup.join(", ")}`).toEqual([]);
  const bad = urls.filter((u) => {
    const url = new URL(u);
    return url.origin !== "https://www.wydolni.pl" || url.pathname.startsWith("/app") || url.search !== "" || url.hash !== "" || (url.pathname !== "/" && url.pathname.endsWith("/"));
  });
  expect(bad, bad.join("\n")).toEqual([]);
});

test("sitemap: żaden adres nie jest przekierowaniem (każdy odpowiada 200 bez 3xx)", async ({ request }) => {
  test.setTimeout(120_000);
  const paths = [...new Set((await sitemapUrls(request)).map((u) => new URL(u).pathname))];
  const problems: string[] = [];
  for (const path of paths) {
    const res = await request.get(path, { maxRedirects: 0 });
    if (res.status() !== 200) problems.push(`${path}: status ${res.status()}`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("robots.txt: wskazuje sitemapę i nie blokuje całego serwisu", async ({ request }) => {
  const res = await request.get("/robots.txt");
  expect(res.status()).toBe(200);
  const txt = await res.text();
  expect(txt).toMatch(/^Sitemap:\s*https:\/\/www\.wydolni\.pl\/sitemap\.xml$/m);
  expect(txt).not.toMatch(/^Disallow:\s*\/\s*$/m);
});

test("kanał RSS: wszystkie linki wewnętrzne odpowiadają 200", async ({ request }) => {
  const xml = await (await request.get("/blog/rss.xml")).text();
  const links = [...xml.matchAll(/<link>([^<]+)<\/link>/g)].map((m) => new URL(m[1]!)).filter((u) => u.hostname.endsWith("wydolni.pl"));
  expect(links.length).toBeGreaterThan(0);
  const problems: string[] = [];
  for (const u of links) {
    const res = await request.get(u.pathname);
    if (res.status() !== 200) problems.push(`${u.pathname}: ${res.status()}`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

// Nieznany slug na trasie dynamicznej ma dawać prawdziwe HTTP 404 (nie „soft 404” z kodem 200).
const dynamicRoots = ["/tempo", "/tabela-tempa", "/plany", "/blog", "/kalkulatory", "/katalog", "/slownik", "/poradniki", "/narzedzia"];
for (const root of dynamicRoots) {
  test(`nieznany adres pod ${root}/… zwraca HTTP 404`, async ({ request }) => {
    const res = await request.get(`${root}/nie-ma-takiego-adresu-xyz`);
    expect(res.status()).toBe(404);
  });
}

test("adres z wielkimi literami lub ukośnikiem na końcu przekierowuje albo zwraca 404 — nigdy 5xx", async ({ request }) => {
  for (const path of ["/Kalkulatory", "/kalkulatory/", "/TEMPO/", "/blog//", "/%E0%A4%A", "/kalkulatory/%00"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBeLessThan(500);
  }
});

test("obrazy na kluczowych stronach ładują się (brak zepsutych <img>)", async ({ page }) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  for (const path of ["/", "/kalkulatory", "/blog", "/katalog", "/tempo", "/plany", "/slownik"]) {
    await page.goto(path, { waitUntil: "load" });
    // leniwe obrazy: przewiń stronę do końca
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 30));
      }
    });
    const broken = await page.locator("img").evaluateAll((imgs) =>
      (imgs as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc !== "").map((i) => i.currentSrc),
    );
    for (const src of broken) problems.push(`${path}: ${src}`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});
