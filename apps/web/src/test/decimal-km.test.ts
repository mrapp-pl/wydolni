import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "./sources";

// `${Number(x.toFixed(2))} km` prints "2.5 km" in the Polish UI. Use formatDistance from @wydolni/core/calculators.
describe("distances in UI strings use a decimal comma (#280)", () => {
  it("no Number(x.toFixed(n)) inside a template string or String(...)", () => {
    const bad: string[] = [];
    for (const file of sources(join(__dirname, ".."), { tsxOnly: true })) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (/(\$\{|String\()\s*Number\([^()]*\.toFixed\(\d+\)\)/.test(line)) bad.push(`${file}:${i + 1}`);
        });
    }
    expect(bad).toEqual([]);
  });
});
