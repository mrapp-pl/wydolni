import { describe, expect, it } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";

// Higiena sitemap i robots.txt: adresy unikalne, kanoniczne (www, https, bez parametrów, fragmentów i końcowego ukośnika),
// priorytety i daty poprawne, robots wskazuje sitemap na www i nie blokuje stron z sitemap.
const entries = sitemap();
const urls = entries.map((e) => new URL(e.url));

describe("sitemap: higiena adresów", () => {
  it("nie jest pusta i ma mieścić się w limicie 50 000 adresów", () => {
    expect(entries.length).toBeGreaterThan(15);
    expect(entries.length).toBeLessThanOrEqual(50_000);
  });

  it("adresy są unikalne", () => {
    const all = entries.map((e) => e.url);
    const dup = all.filter((u, i) => all.indexOf(u) !== i);
    expect(dup).toEqual([]);
  });

  it("każdy adres: https, www.wydolni.pl, bez parametrów, fragmentu i końcowego ukośnika", () => {
    const bad = urls.filter((u) => u.protocol !== "https:" || u.host !== "www.wydolni.pl" || u.search || u.hash || (u.pathname.length > 1 && u.pathname.endsWith("/")));
    expect(bad.map((u) => u.href)).toEqual([]);
  });

  it("ścieżki bez wielkich liter i spacji (kanoniczna forma)", () => {
    expect(urls.filter((u) => /[A-Z\s]/.test(decodeURI(u.pathname))).map((u) => u.pathname)).toEqual([]);
  });

  it("bez stron prywatnych i technicznych (/app, /api, /auth, /admin)", () => {
    expect(urls.filter((u) => /^\/(app|api|auth|admin)(\/|$)/.test(u.pathname)).map((u) => u.pathname)).toEqual([]);
  });

  it("lastModified, jeśli jest, to poprawna data nieodległa w przyszłość; priority w 0–1", () => {
    const day = 86_400_000;
    for (const e of entries) {
      if (e.lastModified !== undefined) {
        const ms = new Date(e.lastModified).getTime();
        expect(Number.isNaN(ms), e.url).toBe(false);
        expect(ms, `${e.url} z datą z przyszłości`).toBeLessThanOrEqual(Date.now() + 2 * day);
      }
      if (e.priority !== undefined) {
        expect(e.priority, e.url).toBeGreaterThanOrEqual(0);
        expect(e.priority, e.url).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("robots.txt", () => {
  const r = robots();
  const rules = Array.isArray(r.rules) ? r.rules : [r.rules];

  it("wskazuje sitemap na www.wydolni.pl", () => {
    expect(r.sitemap).toBe("https://www.wydolni.pl/sitemap.xml");
  });

  it("żaden adres z sitemap nie jest zablokowany (disallow)", () => {
    const disallow = rules.flatMap((x) => (x.disallow === undefined ? [] : Array.isArray(x.disallow) ? x.disallow : [x.disallow]));
    const blocked = urls.filter((u) => disallow.some((d) => d && u.pathname.startsWith(d)));
    expect(blocked.map((u) => u.pathname)).toEqual([]);
  });

  it("nie blokuje całej witryny", () => {
    const disallow = rules.flatMap((x) => (x.disallow === undefined ? [] : Array.isArray(x.disallow) ? x.disallow : [x.disallow]));
    expect(disallow).not.toContain("/");
  });
});
