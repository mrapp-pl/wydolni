// Kontrola SEO technicznego zbudowanych stron publicznych (bez przeglądarki i płatnych usług).
// Użycie po buildzie: `node scripts/seo-check.mjs`. Dla każdej wyrenderowanej strony (.next/server/app/**/*.html):
// tytuł, opis ≤ 160 znaków, adres kanoniczny z https://www.wydolni.pl, poprawny JSON-LD, sitemap kompletny
// (każda strona bez noindex jest w sitemap, każdy wpis sitemap ma stronę), obrazy z width/height i loading=lazy.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SITE = "https://www.wydolni.pl";
export const MAX_DESCRIPTION = 160;
/** Znane przekroczenia opisu (zgłoszenie „seo”) — lista tylko maleje: poprawiony opis trzeba stąd usunąć. */
export const KNOWN_LONG_DESCRIPTIONS = new Set([
  "/katalog", "/slownik", "/narzedzia/czasy-odcinkow", "/narzedzia/karta-startu",
  "/narzedzia/marszobieg", "/narzedzia/tabliczka-tempa", "/narzedzia/trening-grupowy",
]);
/** Strony publiczne bez danych strukturalnych (listy/hub) — nowe strony treści muszą je mieć. */
export const NO_JSONLD_OK = new Set(["/blog"]);

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
// /w/* to podglądy udostępnionych wyników: metadane i noindex powstają dopiero z parametrów zapytania (poza indeksem z założenia).
const isPrivateRoute = (route) => /^\/(app|admin|api|w|_global-error|_not-found)(\/|$)/.test(route) || route.includes("[");

export function analyzePage(route, html) {
  const problems = [];
  const robots = html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? "";
  const noindex = /noindex/.test(robots);
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
  if (!noindex) {
    if (!title) problems.push(`${route}: brak <title>`);
    if (!description) problems.push(`${route}: brak meta description`);
    else if ([...decode(description)].length > MAX_DESCRIPTION && !KNOWN_LONG_DESCRIPTIONS.has(route))
      problems.push(`${route}: opis ma ${[...decode(description)].length} znaków (> ${MAX_DESCRIPTION})`);
    if (!canonical) problems.push(`${route}: brak adresu kanonicznego`);
    else if (canonical !== SITE + (route === "/" ? "" : route) && canonical !== SITE + route + "/")
      problems.push(`${route}: kanoniczny ${canonical} ≠ ${SITE}${route}`);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    if (blocks.length === 0 && !NO_JSONLD_OK.has(route)) problems.push(`${route}: brak danych strukturalnych (JSON-LD)`);
    for (const block of blocks) {
      try {
        const data = JSON.parse(block);
        if (data["@context"] !== "https://schema.org") problems.push(`${route}: JSON-LD bez @context schema.org`);
        if (!Array.isArray(data["@graph"]) && !data["@type"]) problems.push(`${route}: JSON-LD bez @type/@graph`);
        if (JSON.stringify(data).includes("aggregateRating")) problems.push(`${route}: JSON-LD z aggregateRating (nie mamy ocen)`);
      } catch {
        problems.push(`${route}: JSON-LD nie jest poprawnym JSON-em`);
      }
    }
  }
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\salt=/.test(tag)) problems.push(`${route}: <img> bez alt`);
    if (!/\swidth=/.test(tag) || !/\sheight=/.test(tag)) problems.push(`${route}: <img> bez width/height (CLS)`);
    if (!/loading="lazy"/.test(tag) && !/fetchPriority="high"|fetchpriority="high"/.test(tag)) problems.push(`${route}: <img> bez loading="lazy"`);
  }
  return { problems, noindex };
}

export function checkSitemap(sitemapRoutes, indexableRoutes) {
  const problems = [];
  const inSitemap = new Set(sitemapRoutes);
  for (const r of indexableRoutes) if (!inSitemap.has(r)) problems.push(`${r}: strona indeksowalna, a nie ma jej w sitemap`);
  const pages = new Set(indexableRoutes);
  for (const r of sitemapRoutes) if (!pages.has(r)) problems.push(`${r}: jest w sitemap, ale nie ma takiej strony (lub ma noindex)`);
  return problems;
}

const MAX_IMAGE_BYTES = 60_000;
export function checkPublicImages(files) {
  const problems = [];
  for (const { name, bytes } of files) {
    if (!/\.(png|jpe?g|webp|avif|svg|ico)$/i.test(name)) continue;
    if (/\.(jpe?g|gif|bmp)$/i.test(name)) problems.push(`${name}: format bez kompresji nowoczesnej — użyj WebP/AVIF/PNG/SVG`);
    if (bytes > MAX_IMAGE_BYTES) problems.push(`${name}: ${bytes} B > ${MAX_IMAGE_BYTES} B`);
  }
  return problems;
}

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

/** Sitemap z buildu; gdy jest dynamiczny (brak pliku .body), uruchamia `next start` i pobiera /sitemap.xml. */
export async function readSitemapXml(web, root) {
  const body = path.join(root, "sitemap.xml.body");
  if (fs.existsSync(body)) return fs.readFileSync(body, "utf8");
  const port = 3199;
  const server = spawn("pnpm", ["exec", "next", "start", "-p", String(port), "-H", "127.0.0.1"], { cwd: web, stdio: "ignore" });
  try {
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/sitemap.xml`);
        if (res.ok) return await res.text();
      } catch {
        /* serwer jeszcze startuje */
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    throw new Error("Nie udało się pobrać /sitemap.xml z next start.");
  } finally {
    server.kill();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const web = path.join(path.dirname(fileURLToPath(import.meta.url)), "../apps/web");
  const root = path.join(web, ".next/server/app");
  if (!fs.existsSync(root)) {
    console.error("Brak builda: najpierw `pnpm --filter @wydolni/web build`.");
    process.exit(1);
  }
  const problems = [];
  const indexable = [];
  let count = 0;
  for (const file of walk(root).filter((f) => f.endsWith(".html"))) {
    let route = "/" + path.relative(root, file).split(path.sep).join("/").replace(/\.html$/, "");
    if (route === "/index") route = "/";
    if (isPrivateRoute(route) || route === "/offline") continue;
    count++;
    const r = analyzePage(route, fs.readFileSync(file, "utf8"));
    problems.push(...r.problems);
    if (!r.noindex) indexable.push(route);
  }
  const xml = await readSitemapXml(web, root);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const l of locs) if (!l.startsWith(SITE)) problems.push(`sitemap: ${l} nie jest pod ${SITE}`);
  const sitemapRoutes = locs.map((l) => l.slice(SITE.length) || "/");
  problems.push(...checkSitemap(sitemapRoutes, indexable));
  const pub = path.join(web, "public");
  problems.push(...checkPublicImages(walk(pub).map((f) => ({ name: path.relative(web, f), bytes: fs.statSync(f).size }))));
  if (count < 50 || sitemapRoutes.length < 50) problems.push(`Za mało stron (${count}) lub wpisów sitemap (${sitemapRoutes.length}) — zmienił się układ buildu?`);
  console.log(`SEO: sprawdzono ${count} stron, ${sitemapRoutes.length} wpisów sitemap.`);
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
}
