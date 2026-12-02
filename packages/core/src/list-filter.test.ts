import { describe, expect, it } from "vitest";
import { filterBySearch, normalizeSearch } from "./list-filter";

const items = [
  { name: "Plan żeli", description: "Ile żeli na maraton" },
  { name: "Strefy tętna", description: "Karvonen i Friel" },
  { name: "Prognoza maratonu", description: "Czas na mecie" },
];

describe("filterBySearch", () => {
  it("returns everything for an empty query", () => {
    expect(filterBySearch(items, "  ")).toHaveLength(3);
  });
  it("ignores case and Polish diacritics", () => {
    expect(filterBySearch(items, "zeli").map((i) => i.name)).toEqual(["Plan żeli"]);
    expect(filterBySearch(items, "ŻELI").map((i) => i.name)).toEqual(["Plan żeli"]);
    expect(filterBySearch(items, "tetna")).toHaveLength(1);
  });
  it("requires all words, in any order", () => {
    expect(filterBySearch(items, "maraton zeli")).toHaveLength(1);
    expect(filterBySearch(items, "maraton xyz")).toHaveLength(0);
  });
  it("matches the description", () => {
    expect(filterBySearch(items, "karvonen")).toHaveLength(1);
  });
  it("normalizes ł", () => {
    expect(normalizeSearch("Łódź")).toBe("lodz");
  });
});
