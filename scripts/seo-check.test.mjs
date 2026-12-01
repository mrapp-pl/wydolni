import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzePage, checkPublicImages, checkSitemap } from "./seo-check.mjs";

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
