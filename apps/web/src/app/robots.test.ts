import { describe, expect, it } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";

// robots.txt: żadna strona z sitemap nie może być zablokowana, panel /app zostaje otwarty dla robota
// (żeby zobaczył noindex), a adres mapy strony jest kanoniczny (www.wydolni.pl).
const r = robots();
const rule = Array.isArray(r.rules) ? r.rules[0]! : r.rules;
const disallow = ([] as string[]).concat(rule.disallow ?? []);

describe("robots.txt", () => {
  it("wskazuje sitemap na www.wydolni.pl", () => {
    expect(r.sitemap).toBe("https://www.wydolni.pl/sitemap.xml");
  });

  it("żaden adres z sitemap nie jest zablokowany", () => {
    const blocked = sitemap()
      .map((e) => new URL(e.url).pathname)
      .filter((p) => disallow.some((d) => p.startsWith(d)));
    expect(blocked).toEqual([]);
  });

  it("nie blokuje całego serwisu ani panelu (noindex musi być widoczny)", () => {
    expect(disallow).not.toContain("/");
    expect(disallow.some((d) => "/app/".startsWith(d))).toBe(false);
  });
});
