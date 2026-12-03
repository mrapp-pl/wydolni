import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { analyzePage, checkPublicImages, checkSitemap, isOnDemandRoute, ON_DEMAND_ROUTES, onDemandCandidates } from "./seo-check.mjs";

const page = (over = {}) =>
  `<title>${over.title ?? "Tytuł"}</title><meta name="description" content="${over.desc ?? "Opis"}"/>` +
  `<link rel="canonical" href="${over.canon ?? "https://www.wydolni.pl/x"}"/>` +
  (over.robots ? `<meta name="robots" content="${over.robots}"/>` : "") +
  (over.ld === null ? "" : `<script type="application/ld+json">${over.ld ?? '{"@context":"https://schema.org","@graph":[{"@type":"WebPage"}]}'}</script>`) +
  (over.extra ?? "");

test("poprawna strona nie ma uwag", () => assert.deepEqual(analyzePage("/x", page()).problems, []));

test("opis > 160 znaków, zły kanoniczny, brak JSON-LD, zepsuty JSON-LD", () => {
  assert.equal(analyzePage("/x", page({ desc: "a".repeat(161) })).problems.length, 1);
  assert.match(analyzePage("/x", page({ canon: "https://wydolni.pl/x" })).problems[0], /kanoniczny/);
  assert.match(analyzePage("/x", page({ ld: null })).problems[0], /JSON-LD/);
  assert.match(analyzePage("/x", page({ ld: "{zepsuty" })).problems[0], /poprawnym JSON/);
  assert.match(analyzePage("/x", page({ ld: '{"@context":"https://schema.org","@type":"Product","aggregateRating":{}}' })).problems[0], /aggregateRating/);
});

test("strona z noindex nie wymaga meta", () => {
  const r = analyzePage("/logowanie", "<meta name=\"robots\" content=\"noindex, follow\"/>");
  assert.deepEqual(r.problems, []);
  assert.equal(r.noindex, true);
});

test("obrazy: alt, wymiary i lazy-loading", () => {
  assert.equal(analyzePage("/x", page({ extra: '<img src="a.png"/>' })).problems.length, 3);
  assert.deepEqual(analyzePage("/x", page({ extra: '<img src="a.png" alt="" width="1" height="1" loading="lazy"/>' })).problems, []);
});

test("sitemap: brakująca strona i wpis bez strony", () => {
  assert.deepEqual(checkSitemap(["/", "/a"], ["/", "/a"]), []);
  assert.equal(checkSitemap(["/"], ["/", "/a"]).length, 1);
  assert.equal(checkSitemap(["/", "/b"], ["/"]).length, 1);
});

test("obrazy w public: rozmiar i format", () => {
  assert.deepEqual(checkPublicImages([{ name: "a.png", bytes: 5000 }, { name: "sw.js", bytes: 999999 }]), []);
  assert.equal(checkPublicImages([{ name: "a.png", bytes: 60001 }, { name: "b.jpg", bytes: 10 }]).length, 2);
});

test("trasy na żądanie: tylko ich adresy bez strony w buildzie idą do renderu, reszta zostaje błędem sitemap", () => {
  assert.equal(isOnDemandRoute("/katalog/s9"), true);
  assert.equal(isOnDemandRoute("/tempo/10-km-42-min"), true);
  assert.equal(isOnDemandRoute("/katalog"), false);
  assert.equal(isOnDemandRoute("/katalog/s9/x"), false);
  assert.equal(isOnDemandRoute("/poradniki/nie-ma"), false);
  const sitemap = ["/", "/katalog", "/katalog/d1", "/katalog/s9", "/poradniki/nie-ma"];
  assert.deepEqual(onDemandCandidates(sitemap, ["/", "/katalog", "/katalog/d1"]), ["/katalog/s9"]);
  // Wpis sitemap spoza tras na żądanie (albo z błędnym slugiem — render zwraca 404) nadal jest błędem.
  assert.equal(checkSitemap(sitemap, ["/", "/katalog", "/katalog/d1", "/katalog/s9"]).length, 1);
});

test("ON_DEMAND_ROUTES = publiczne strony z prerenderSubset (apps/web/src/lib/prerender.ts)", () => {
  const app = path.join(path.dirname(fileURLToPath(import.meta.url)), "../apps/web/src/app/(public)");
  const pages = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? pages(path.join(dir, e.name)) : e.name === "page.tsx" ? [path.join(dir, e.name)] : [],
    );
  const subsetRoutes = pages(app)
    .filter((file) => fs.readFileSync(file, "utf8").includes("prerenderSubset("))
    .map((file) => "/" + path.relative(app, path.dirname(file)).split(path.sep).join("/"));
  assert.deepEqual([...subsetRoutes].sort(), [...ON_DEMAND_ROUTES].sort());
});
