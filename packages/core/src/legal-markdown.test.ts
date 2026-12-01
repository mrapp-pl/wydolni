import { describe, expect, it } from "vitest";
import { headingSlug, legalToc, publicLegalMarkdown } from "./legal-markdown";

const SAMPLE = [
  "# Regulamin",
  "",
  "> SZKIC DO PRZEGLĄDU PRAWNIKA",
  "> druga linia notki",
  "",
  "Wersja: 1.0",
  "",
  "## § 1. Postanowienia ogólne",
  "",
  "Treść jeden.",
  "",
  "> ⚖️ Uwaga dla prawnika: sprawdzić.",
  "",
  "> Zwykły cytat w treści.",
  "",
  "## § 2. Zasady",
  "",
  "Treść dwa.",
  "",
  "---",
  "",
  "## Część wewnętrzna",
  "",
  "Tajne.",
].join("\n");

describe("publicLegalMarkdown", () => {
  it("usuwa H1, notkę szkicu, linię wersji i uwagi dla prawnika", () => {
    const out = publicLegalMarkdown(SAMPLE, { publicUntil: undefined });
    expect(out).not.toContain("# Regulamin");
    expect(out).not.toContain("SZKIC");
    expect(out).not.toContain("druga linia notki");
    expect(out).not.toContain("Wersja:");
    expect(out).not.toContain("⚖️");
    expect(out).toContain("## § 1. Postanowienia ogólne");
    expect(out).toContain("Treść jeden.");
  });

  it("zachowuje zwykłe cytaty po pierwszym nagłówku treści", () => {
    expect(publicLegalMarkdown(SAMPLE, { publicUntil: undefined })).toContain("> Zwykły cytat w treści.");
  });

  it("odcina część wewnętrzną od znacznika publicUntil", () => {
    const out = publicLegalMarkdown(SAMPLE, { publicUntil: "## Część wewnętrzna" });
    expect(out).not.toContain("Tajne");
    expect(out).not.toContain("Część wewnętrzna");
    expect(out).toContain("Treść dwa.");
  });

  it("obcina końcowe separatory i kończy jednym znakiem nowej linii", () => {
    const out = publicLegalMarkdown(SAMPLE, { publicUntil: "## Część wewnętrzna" });
    expect(out.endsWith("Treść dwa.\n")).toBe(true);
  });

  it("normalizuje CRLF i BOM oraz zwija puste linie", () => {
    const out = publicLegalMarkdown("﻿## A\r\n\r\n\r\n\r\ntekst\r\n", { publicUntil: undefined });
    expect(out).toBe("## A\n\ntekst\n");
  });

  it("ignoruje nieobecny znacznik publicUntil", () => {
    const out = publicLegalMarkdown(SAMPLE, { publicUntil: "## Nie ma takiego" });
    expect(out).toContain("Tajne.");
  });
});

describe("headingSlug", () => {
  it("usuwa polskie znaki i znaki specjalne", () => {
    expect(headingSlug("§ 1. Postanowienia ogólne")).toBe("1-postanowienia-ogolne");
    expect(headingSlug("Zażółć gęślą jaźń")).toBe("zazolc-gesla-jazn");
  });

  it("nie zostawia myślników na brzegach", () => {
    expect(headingSlug("  --Test!!  ")).toBe("test");
  });
});

describe("legalToc", () => {
  it("zwraca tylko nagłówki H2 bez znaczników Markdown", () => {
    const toc = legalToc("# Tytuł\n\n## **§ 1.** Ogólne\n\n### Podpunkt\n\n## `§ 2.` Dane_osobowe\n");
    expect(toc).toEqual([
      { id: "1-ogolne", text: "§ 1. Ogólne" },
      { id: "2-daneosobowe", text: "§ 2. Daneosobowe" },
    ]);
  });

  it("zwraca pustą listę bez nagłówków H2", () => {
    expect(legalToc("tylko tekst")).toEqual([]);
  });
});
