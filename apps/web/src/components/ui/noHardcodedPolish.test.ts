import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

const PL = "[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]";
// Atrybuty widoczne dla użytkownika z literałem: aria-label="…", title='…', placeholder="…", alt="…".
const ATTR = new RegExp(`\\b(?:aria-label|title|placeholder|alt)=(?:"[^"{}]*${PL}[^"{}]*"|'[^'{}]*${PL}[^'{}]*')`, "g");
// Tekst JSX między znacznikami: >Polskie słowo<
const TEXT = new RegExp(`>[^<>{}\\n]*${PL}[^<>{}\\n]*<`, "g");
const ALLOWED = ["Open Food Facts", "Wydolni"];

describe("napisy interfejsu przez pliki tłumaczeń", () => {
  it("placeholder pól nie ma literałów — tylko t()", () => {
    const root = join(__dirname, "..", "..");
    const offenders: string[] = [];
    for (const file of sources(root)) {
      const text = readFileSync(file, "utf8");
      for (const m of text.match(/\bplaceholder=(?:"[^"]*"|'[^']*'|\{[^}]*\})/g) ?? []) {
        // wyrażenie bez wywołań t("…") i bez literałów złożonych z samych cyfr (np. „0”) nie powinno mieć napisów
        const rest = m.replace(/\bt\((?:"[^"]*"|'[^']*'|`[^`]*`)\)/g, "");
        const literals = (rest.match(/"[^"]*"|'[^']*'|`[^`]*`/g) ?? []).filter((l) => !/^.\d*.$/.test(l));
        if (literals.length > 0) offenders.push(`${relative(root, file)}: ${m}`);
      }
    }
    expect(offenders).toEqual([]);
  });
  it("komponenty nie mają polskich literałów w atrybutach i tekście JSX (użyj t())", () => {
    const root = join(__dirname, "..", "..");
    const offenders: string[] = [];
    for (const file of sources(root, { tsxOnly: true })) {
      const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      for (const m of [...(text.match(ATTR) ?? []), ...(text.match(TEXT) ?? [])]) {
        if (ALLOWED.some((a) => m.includes(a))) continue;
        offenders.push(`${relative(root, file)}: ${m.trim()}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
