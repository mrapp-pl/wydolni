import { describe, expect, it } from "vitest";
import { calcMethodUrl, MOBILE_CALC_SLUGS, resolveSiteUrl, SITE_DEFAULT_URL, SITE_REDIRECT_HOSTS, printSiteUrl } from "./site";

describe("adres serwisu", () => {
  it("domyślnie to kanoniczne www.wydolni.pl, nie vercel.app", () => {
    expect(SITE_DEFAULT_URL).toBe("https://www.wydolni.pl");
    expect(SITE_DEFAULT_URL).not.toContain("vercel.app");
    expect(resolveSiteUrl(undefined)).toBe(SITE_DEFAULT_URL);
    expect(resolveSiteUrl("  ")).toBe(SITE_DEFAULT_URL);
  });
  it("nadpisanie z podglądu traci końcowy ukośnik", () => {
    expect(resolveSiteUrl("https://wydolni-git-x.vercel.app//")).toBe("https://wydolni-git-x.vercel.app");
  });
  it("przekierowywane są tylko hosty produkcyjne, nie podglądy", () => {
    expect(SITE_REDIRECT_HOSTS).toContain("wydolni.vercel.app");
    expect(SITE_REDIRECT_HOSTS.every((h) => !h.includes("-git-"))).toBe(true);
    expect(SITE_REDIRECT_HOSTS).not.toContain("www.wydolni.pl");
  });
  it("sitemap i linki kanoniczne zbudowane z adresu mają nową domenę", () => {
    const url = (p: string) => `${resolveSiteUrl(undefined)}${p}`;
    expect(url("/sitemap.xml")).toBe("https://www.wydolni.pl/sitemap.xml");
  });
});

describe("printSiteUrl", () => {
  it("host bez protokołu + ścieżka", () => {
    expect(printSiteUrl("/narzedzia/karta-startu")).toBe("www.wydolni.pl/narzedzia/karta-startu");
  });
  it("bez parametrów, fragmentu i końcowego ukośnika", () => {
    expect(printSiteUrl("/kalkulatory/wyzwanie-4-tygodnie/?utm=1#c=abc")).toBe("www.wydolni.pl/kalkulatory/wyzwanie-4-tygodnie");
  });
  it("błędna ścieżka → sam host; nadpisanie hosta działa", () => {
    expect(printSiteUrl("narzedzia")).toBe("www.wydolni.pl");
    expect(printSiteUrl("/x", "https://wydolni-git-x.vercel.app/")).toBe("wydolni-git-x.vercel.app/x");
  });
});

describe("calcMethodUrl", () => {
  it("builds the method page address from the canonical site", () => {
    expect(calcMethodUrl("strefy-tetna")).toBe("https://www.wydolni.pl/kalkulatory/strefy-tetna");
    expect(calcMethodUrl("strefy-tetna", "https://preview.example//")).toBe("https://preview.example/kalkulatory/strefy-tetna");
  });
  it("has a slug for each of the seventeen mobile calculators", () => {
    expect(Object.keys(MOBILE_CALC_SLUGS)).toHaveLength(17);
  });
});
