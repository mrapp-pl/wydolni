import { describe, expect, it } from "vitest";
import { pl } from "./pl";
import { tp } from "./index";

// Walks the whole Polish catalog and fails on a plain string that puts a counted noun right after `{count}`
// ("{count} wpisów"): the form is only right for some numbers. Use a one/few/many/other object (see `tp`).
const NOT_A_NOUN = new Set(["z", "×", "kcal", "g", "ml", "mg", "km", "min", "h", "s", "poz.", "szkl.", "tyg.", "w", "i", "na", "do", "of"]);
// Strings where the number can never be 1 (documented), so a single form is right.
const KNOWN_SAFE = new Set([
  "calc.raceWeek.daysBefore", // only called for 2..6 days before the start (0 and 1 have their own keys)
  "journal.efficiency.basis", // at least MIN_COMPARABLE_RUNS (3) runs: "z 3 biegami"
]);
const COUNTED = /\{count\}\s+([\p{L}.×]+)/gu;

function* leaves(node: unknown, path: string): Generator<[string, string]> {
  if (typeof node === "string") yield [path, node];
  else if (typeof node === "object" && node !== null) {
    const o = node as Record<string, unknown>;
    // plural objects are the fix, not the problem
    if ("one" in o && "few" in o && "many" in o && "other" in o) return;
    for (const [k, v] of Object.entries(o)) yield* leaves(v, path ? `${path}.${k}` : k);
  }
}

describe("fixed plural forms next to {count}", () => {
  it("no plain string has a counted noun right after {count}", () => {
    const bad: string[] = [];
    for (const [path, text] of leaves(pl, "")) {
      if (KNOWN_SAFE.has(path)) continue;
      for (const m of text.matchAll(COUNTED)) {
        const word = m[1] ?? "";
        if (!NOT_A_NOUN.has(word.toLowerCase())) bad.push(`${path}: "{count} ${word}"`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe("converted plural strings", () => {
  const cases: Array<[Parameters<typeof tp>[0], number, string]> = [
    ["nutrition.csvImport.confirm", 1, "Dodaj 1 posiłek"],
    ["nutrition.csvImport.confirm", 2, "Dodaj 2 posiłki"],
    ["nutrition.csvImport.confirm", 5, "Dodaj 5 posiłków"],
    ["nutrition.csvImport.confirm", 22, "Dodaj 22 posiłki"],
    ["nutrition.csvImport.duplicates", 1, "Pominięto 1 wpis, który"],
    ["nutrition.csvImport.duplicates", 5, "Pominięto 5 wpisów, które"],
    ["nutrition.csvImport.duplicates", 22, "Pominięto 22 wpisy, które"],
    ["dashboard.tiles.streak.explain.shieldNone", 1, "po 1 tygodniu"],
    ["dashboard.tiles.streak.explain.shieldNone", 4, "po 4 tygodniach"],
    ["settings.connections.garminImport.overwrites", 1, "1 dzień ma już"],
    ["settings.connections.garminImport.overwrites", 2, "2 dni mają już"],
    ["settings.connections.garminImport.overwrites", 5, "5 dni ma już"],
  ];
  it.each(cases)("%s with %i", (key, n, expected) => {
    expect(tp(key, n, { list: "x" })).toContain(expected);
  });
});
