import { describe, expect, it } from "vitest";
import {
  countWords,
  extractImages,
  extractLinks,
  hostOf,
  isListSection,
  listItems,
  normalizeUrl,
  splitSections,
  toPlainText,
} from "./markdown";

describe("linki i obrazy", () => {
  it("wyciąga linki Markdown i autolinki, ale nie obrazy", () => {
    const md = "Zobacz [źródło](https://a.pl/x \"tytuł\") oraz <https://b.pl>.\n![alt](https://c.pl/i.png)";
    const links = extractLinks(md);
    expect(links.map((l) => l.url)).toEqual(["https://a.pl/x", "https://b.pl"]);
    expect(links[0]?.text).toBe("źródło");
    expect(extractImages(md)).toEqual([{ alt: "alt", url: "https://c.pl/i.png" }]);
  });
});

describe("splitSections", () => {
  it("dzieli po ## i ignoruje nagłówki w blokach kodu", () => {
    const md = "Wstęp\n## Pierwsza\ntekst\n```\n## nie nagłówek\n```\n## Druga\nkoniec";
    const s = splitSections(md);
    expect(s.map((x) => x.heading)).toEqual(["", "Pierwsza", "Druga"]);
    expect(s[1]?.lines).toContain("## nie nagłówek");
  });
  it("pomija pusty wstęp", () => {
    expect(splitSections("## A\nx").map((x) => x.heading)).toEqual(["A"]);
  });
});

describe("listy", () => {
  it("listItems skleja linie kontynuacji", () => {
    expect(listItems(["- raz", "  dalej", "1. dwa", "akapit"])).toEqual(["raz dalej", "dwa"]);
  });
  it("isListSection wymaga samych punktów", () => {
    expect(isListSection(["- a", "", "- b"])).toBe(true);
    expect(isListSection(["- a", "zwykły akapit"])).toBe(false);
    expect(isListSection([""])).toBe(false);
  });
});

describe("toPlainText i countWords", () => {
  it("usuwa składnię, kod i adresy", () => {
    const text = toPlainText("## Tytuł\n**tak** [link](https://x.pl) ```kod``` https://y.pl");
    expect(text).not.toMatch(/[*#`]|https/);
    expect(text).toContain("Tytuł");
    expect(text).toContain("link");
  });
  it("keepLinkText: false usuwa tekst linku", () => {
    expect(toPlainText("a [tytuł źródła](https://x.pl) b", { keepLinkText: false })).not.toContain("tytuł");
  });
  it("liczy słowa z polskimi znakami i łącznikami", () => {
    expect(countWords("Bieg w-f żółw, 10 km!")).toBe(5);
    expect(countWords("")).toBe(0);
  });
});

describe("normalizeUrl i hostOf", () => {
  it("usuwa www, hash, końcowy ukośnik i parametry śledzące", () => {
    expect(normalizeUrl("https://WWW.Example.com/a/?utm_source=x&id=2#frag")).toBe("example.com/a?id=2");
  });
  it("nieparsowalny adres zwraca przycięty", () => {
    expect(normalizeUrl("  nie-url ")).toBe("nie-url");
  });
  it("hostOf zwraca host bez www albo null", () => {
    expect(hostOf("https://www.Bieganie.pl/x")).toBe("bieganie.pl");
    expect(hostOf("xx")).toBeNull();
  });
});
