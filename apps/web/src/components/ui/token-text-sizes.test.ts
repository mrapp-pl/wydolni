import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** `globals.css` resets `--text-*`, so Tailwind sizes outside the token scale (xs–xxl) generate no CSS at all. */
const MISSING = /(?:^|[\s"'`:])text-(?:2xl|3xl|4xl|5xl|6xl|base)(?![\w-])/;

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(name) && !/\.test\.tsx$/.test(name)) out.push(p);
  }
  return out;
}

describe("text size classes", () => {
  it("only use sizes that exist in the token scale", () => {
    const root = join(__dirname, "..", "..");
    const bad = walk(root).filter((f) => MISSING.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
