import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readRouteCatalog } from "./route-catalog-files";

const route = {
  id: "petla-parku", name: "Pętla parku", city: "Kraków", citySlug: "krakow",
  distanceKm: 5, ascentM: 10, surface: "szuter", notes: "Płaska pętla wokół parku.", license: "CC-BY-4.0",
};

describe("readRouteCatalog", () => {
  it("brak katalogu = pusta lista", () => {
    expect(readRouteCatalog(join(tmpdir(), "nie-ma-takiego-katalogu-tras"))).toEqual([]);
  });

  it("czyta poprawne trasy z podkatalogów miast i pomija błędne pliki", () => {
    const dir = mkdtempSync(join(tmpdir(), "trasy-"));
    mkdirSync(join(dir, "krakow"));
    writeFileSync(join(dir, "krakow", "petla-parku.json"), JSON.stringify(route));
    writeFileSync(join(dir, "krakow", "zly.json"), "{ nie json");
    writeFileSync(join(dir, "krakow", "pusty.json"), JSON.stringify({ id: "x" }));
    writeFileSync(join(dir, "README.md"), "# opis");
    const routes = readRouteCatalog(dir);
    expect(routes.map((r) => r.id)).toEqual(["petla-parku"]);
  });
});
