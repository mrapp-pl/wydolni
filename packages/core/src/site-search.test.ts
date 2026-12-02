import { describe, expect, it } from "vitest";
import { normalizeSearchText, searchEntries, type SearchEntry } from "./site-search";

const e = (title: string, description: string, kind: SearchEntry["kind"] = "calculator"): SearchEntry => ({
  title,
  description,
  href: `/x/${title}`,
  kind,
});

const ENTRIES = [
  e("Kalkulator tempa", "Przelicz dystans i czas na tempo."),
  e("Półmaraton: tabela", "Czas na dystansie 21,0975 km."),
  e("Maraton", "Półmaraton to połowa dystansu maratonu."),
  e("Żel energetyczny", "Ile żeli zabrać na bieg."),
];

describe("normalizeSearchText", () => {
  it("lowercases and strips Polish diacritics", () => {
    expect(normalizeSearchText("  Żółć  GĘŚLĄ ")).toBe("zolc gesla");
  });
});

describe("searchEntries", () => {
  it("ignores diacritics in both query and entries", () => {
    expect(searchEntries(ENTRIES, "polmaraton").map((r) => r.title)).toEqual(["Półmaraton: tabela", "Maraton"]);
    expect(searchEntries(ENTRIES, "ŻEL energ").map((r) => r.title)).toEqual(["Żel energetyczny"]);
  });

  it("ranks title hits above description-only hits", () => {
    expect(searchEntries(ENTRIES, "polmaraton")[0]!.title).toBe("Półmaraton: tabela");
  });

  it("requires every word to match", () => {
    expect(searchEntries(ENTRIES, "temp dystans").map((r) => r.title)).toEqual(["Kalkulator tempa"]);
    expect(searchEntries(ENTRIES, "tempa rower")).toEqual([]);
  });

  it("returns nothing for an empty or blank query", () => {
    expect(searchEntries(ENTRIES, "")).toEqual([]);
    expect(searchEntries(ENTRIES, "   ")).toEqual([]);
  });

  it("keeps list order on ties and respects the limit", () => {
    const many = Array.from({ length: 5 }, (_, i) => e(`Bieg ${i}`, ""));
    expect(searchEntries(many, "bieg").map((r) => r.title)).toEqual(["Bieg 0", "Bieg 1", "Bieg 2", "Bieg 3", "Bieg 4"]);
    expect(searchEntries(many, "bieg", 2)).toHaveLength(2);
  });
});
