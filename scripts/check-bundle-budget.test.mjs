import assert from "node:assert/strict";
import test from "node:test";
import { assetsOf, budgetFor, measure } from "./check-bundle-budget.mjs";

test("budgetFor: interaktywne mają wyższy próg niż strony treści", () => {
  assert.ok(budgetFor("/kalkulatory/strefy-tetna").js > budgetFor("/blog").js);
  assert.equal(budgetFor("/").name, "strony treści (domyślne)");
  assert.equal(budgetFor("/embed/kalkulator-tempa").js, budgetFor("/kalkulatory/strefy-tetna").js);
});

test("assetsOf: unikalne pliki JS i CSS, bez innych linków", () => {
  const html = '<script src="/_next/static/a.js"></script><script src="/_next/static/a.js"></script><link href="/_next/static/b.css"/><link href="/x.js"/>';
  assert.deepEqual(assetsOf(html), ["/_next/static/a.js", "/_next/static/b.css"]);
});

test("measure: rozdziela JS i CSS", () => {
  const m = measure('<script src="/_next/static/a.js"></script><link href="/_next/static/b.css"/>', () => Buffer.from("x".repeat(1000)));
  assert.ok(m.js > 0 && m.css > 0);
});
