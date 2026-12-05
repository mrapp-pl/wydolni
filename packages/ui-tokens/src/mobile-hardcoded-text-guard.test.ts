import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard: UI hints/placeholders/labels in the mobile app come from translation files, never string literals.
const ROOT = join(__dirname, "../../../apps/mobile/src");
const LITERAL = /\b(hint|placeholder|label)=("[^"]*"|\{"[^"]*"\}|\{`[^`$]*`\})/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".tsx") && !path.endsWith("komponenty.tsx") ? [path] : [];
  });
}

describe("mobile UI text lives in translation files", () => {
  it("has no string literals in hint=/placeholder=/label= props", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(ROOT)) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(LITERAL)) if (/\p{L}/u.test(m[2] ?? "")) offenders.push(`${file.slice(ROOT.length + 1)}: ${m[0]}`);
    }
    expect(offenders).toEqual([]);
  });
});
