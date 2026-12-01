import { describe, expect, it } from "vitest";
import { blockedHosts, loadSources, parseSources, portalHosts, type SourcesFile } from "./sources";

const base = {
  checked: "2026-11-02",
  userAgent: "WydolniBot/0.1 (+https://wydolni.app)",
  robotsToken: "WydolniBot",
};

const src = (over: Record<string, unknown> = {}) => ({
  id: "przyklad",
  name: "Przykład",
  kind: "primary",
  lang: "pl",
  homepage: "https://example.org/news",
  fetch: "search",
  roles: ["zwiadowca"],
  notes: "",
  ...over,
});

describe("sources.json", () => {
  it("prawdziwy plik źródeł przechodzi walidację", () => {
    const file = loadSources();
    expect(file.sources.length).toBeGreaterThan(0);
    expect(file.userAgent).toContain(file.robotsToken);
  });

  it("odrzuca powtórzone id", () => {
    expect(() => parseSources({ ...base, sources: [src(), src({ name: "Inne" })] })).toThrow(/powtórzone id/);
  });

  it("fetch=rss wymaga adresu kanału", () => {
    expect(() => parseSources({ ...base, sources: [src({ fetch: "rss" })] })).toThrow(/bez feed/);
    expect(() =>
      parseSources({ ...base, sources: [src({ fetch: "rss", feed: "https://example.org/rss.xml" })] }),
    ).not.toThrow();
  });

  it("odrzuca złe id, pustą listę źródeł i brak ról", () => {
    expect(() => parseSources({ ...base, sources: [src({ id: "Zle Id" })] })).toThrow();
    expect(() => parseSources({ ...base, sources: [] })).toThrow();
    expect(() => parseSources({ ...base, sources: [src({ roles: [] })] })).toThrow();
  });

  it("portalHosts i blockedHosts wybierają właściwe rodzaje źródeł", () => {
    const file: SourcesFile = parseSources({
      ...base,
      sources: [
        src({ id: "a", kind: "portal", homepage: "https://www.portal.pl/biegi" }),
        src({ id: "b", kind: "primary", homepage: "https://federacja.pl" }),
        src({ id: "c", kind: "media", fetch: "none", homepage: "https://media.example.com" }),
      ],
    });
    expect(portalHosts(file)).toHaveLength(1);
    expect(portalHosts(file)[0]).toContain("portal.pl");
    expect(blockedHosts(file)).toHaveLength(1);
    expect(blockedHosts(file)[0]).toContain("media.example.com");
  });
});
