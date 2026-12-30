import { describe, expect, it } from "vitest";
import { readRouteCatalog } from "./route-catalog-files";

const route = {
  id: "petla-parku", name: "Pętla parku", city: "Kraków", citySlug: "krakow",
  distanceKm: 5, ascentM: 10, surface: "szuter", notes: "Płaska pętla wokół parku.", license: "CC-BY-4.0",
};

describe("readRouteCatalog", () => {
  it("brak plików = pusta lista", () => {
    expect(readRouteCatalog({})).toEqual([]);
  });

  it("czyta poprawne trasy i pomija błędne pliki", () => {
    const files = { "../content/trasy/krakow/petla-parku.json": route, "../content/trasy/krakow/pusty.json": { id: "x" } };
    expect(readRouteCatalog(files).map((r) => r.id)).toEqual(["petla-parku"]);
  });
});
