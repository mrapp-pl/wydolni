import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

// Visible text in nutrition and dashboard components comes from the translation files (`t(...)`), never a bare JSX
// text node: a literal like `<span>kcal</span>` skips translation and drifts from the rest of the UI. The web twin of
// the mobile hard-coded-text guard.

/** Bare text nodes that are fine on purpose (brand names, symbols). Keep each entry commented. */
const ALLOWED: ReadonlyArray<string> = [
  "Open Food Facts", // third-party database name, not translated
  "g", // SI unit symbol next to a gram input, identical in every language
];

const DIRS = ["components/nutrition", "components/dashboard"];
// `>` + text containing a letter + `<`, with no braces: a JSX text node that is not an expression.
const TEXT_NODE = />\s*([^<>{}=;()\n]*[A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż][^<>{}=;()\n]*)\s*</g;

describe("bare JSX text in nutrition and dashboard components", () => {
  it("has no literal text nodes (use translation keys)", () => {
    const root = new URL("../..", import.meta.url).pathname;
    const offenders: string[] = [];
    for (const dir of DIRS) {
      for (const file of sources(`${root}${dir}`, { tsxOnly: true })) {
        const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
        for (const m of text.matchAll(TEXT_NODE)) {
          const node = m[1].trim();
          if (node && !ALLOWED.includes(node) && !/^(=|\|)/.test(node) && !/\b(?:const|return|import|type|interface)\b/.test(node) && !/[:?|&]/.test(node)) {
            offenders.push(`${relative(root, file)}: ${node.slice(0, 60)}`);
          }
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("flags a literal text node (guard self-check)", () => {
    expect([..."<span>kcal</span>".matchAll(TEXT_NODE)].map((m) => m[1].trim())).toEqual(["kcal"]);
  });
});
