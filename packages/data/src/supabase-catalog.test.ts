// Seed `catalog_units` w migracji musi mieć te same kody i id co katalog w core — plan zapisuje
// `catalog_unit_id = catalogUnitId(kod)` już w trybie lokalnym, a w bazie to klucz obcy.

import { readdirSync, readFileSync } from "node:fs";
import { CATALOG } from "@wydolni/core/catalog";
import { describe, expect, it } from "vitest";
import { catalogUnitId } from "./plan";

const MIGRATIONS = new URL("../../../supabase/migrations/", import.meta.url);

function seededUnits(): Map<string, string> {
  const units = new Map<string, string>();
  const row = /\(\s*'(c47a1000-[0-9a-f-]+)',\s*'([A-Z]{1,3}[0-9]{1,3})'/g;
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    for (const m of readFileSync(new URL(file, MIGRATIONS), "utf8").matchAll(row)) units.set(m[2]!, m[1]!);
  }
  return units;
}

describe("seed katalogu jednostek w migracjach", () => {
  it("każda jednostka z core jest w bazie z id = catalogUnitId(kod)", () => {
    const seeded = seededUnits();
    expect(CATALOG.filter((u) => seeded.get(u.code) !== catalogUnitId(u.code)).map((u) => u.code)).toEqual([]);
  });

  it("baza nie ma jednostek, których core nie zna", () => {
    const codes = new Set(CATALOG.map((u) => u.code));
    expect([...seededUnits().keys()].filter((code) => !codes.has(code))).toEqual([]);
  });
});
