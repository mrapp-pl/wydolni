import { expect, test } from "@playwright/test";

// Zdrowie treści wszystkich stron z sitemap — samo HTML z serwera (bez przeglądarki, więc szybko),
// bez sieci, kont i sekretów. Łapie: brak/powtórzony opis, zepsute JSON-LD, obrazki bez alt,
// wartości „NaN/undefined/4:60” w wyrenderowanym tekście, zły język dokumentu.
async function sitemapPaths(request: import("@playwright/test").APIRequestContext): Promise<string[]> {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
  expect(paths.length).toBeGreaterThan(10);
  return paths;
}

// „4:60” w cudzysłowie polskim to objaśnienie w treści (np. „nigdy nie zobaczysz „4:60””), nie błąd.
const BAD_TEXT = /\bNaN\b|\bInfinity\b|\bundefined\b|\[object Object\]|(?<!„)\b\d{1,2}:60\b(?!”)/;

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ");
}

test("strony z sitemap: lang=pl, jeden h1, opis meta, og:title, unikalne opisy", async ({ request }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  const descriptions = new Map<string, string>();
  for (const path of await sitemapPaths(request)) {
    const html = await (await request.get(path)).text();
    if (!/<html[^>]+lang="pl/i.test(html)) problems.push(`${path}: brak lang="pl" na <html>`);
    const h1 = (html.match(/<h1[\s>]/gi) ?? []).length;
    if (h1 !== 1) problems.push(`${path}: ${h1} elementów <h1> (powinien być 1)`);
    const desc = html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)?.[1]?.trim();
    if (!desc) problems.push(`${path}: brak meta description`);
    else {
      if (desc.length < 50) problems.push(`${path}: meta description za krótki (${desc.length} znaków)`);
      const other = descriptions.get(desc);
      if (other) problems.push(`${path}: ten sam opis co ${other}`);
      else descriptions.set(desc, path);
    }
    if (!/<meta[^>]+property="og:title"/i.test(html)) problems.push(`${path}: brak og:title`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("strony z sitemap: JSON-LD jest poprawnym JSON-em z @context i @type", async ({ request }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  for (const path of await sitemapPaths(request)) {
    const html = await (await request.get(path)).text();
    for (const m of html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const data = JSON.parse(m[1]!) as Record<string, unknown> | Record<string, unknown>[];
        for (const node of Array.isArray(data) ? data : [data]) {
          if (!node["@context"] && !node["@graph"]) problems.push(`${path}: JSON-LD bez @context`);
          if (!node["@type"] && !node["@graph"]) problems.push(`${path}: JSON-LD bez @type`);
        }
      } catch (e) {
        problems.push(`${path}: JSON-LD nie jest poprawnym JSON-em (${(e as Error).message})`);
      }
    }
  }
  expect(problems, problems.join("\n")).toEqual([]);
});

test("strony z sitemap: obrazki mają alt, a w tekście nie ma NaN, undefined ani „4:60”", async ({ request }) => {
  test.setTimeout(180_000);
  const problems: string[] = [];
  for (const path of await sitemapPaths(request)) {
    const html = await (await request.get(path)).text();
    for (const img of html.match(/<img\b[^>]*>/gi) ?? []) {
      if (!/\balt=/i.test(img)) problems.push(`${path}: <img> bez alt: ${img.slice(0, 80)}`);
    }
    const bad = visibleText(html).match(BAD_TEXT);
    if (bad) problems.push(`${path}: w tekście strony „${bad[0]}”`);
  }
  expect(problems, problems.join("\n")).toEqual([]);
});
