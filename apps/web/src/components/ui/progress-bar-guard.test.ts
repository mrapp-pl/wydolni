import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
const ALLOWED = new Set(["components/ui/ProgressBar.tsx", "components/ui/MacroBars.tsx"]);

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".tsx") && !p.endsWith(".test.tsx") ? [p] : [];
  });
}

describe("one progress bar", () => {
  it("no screen hand-builds a progressbar; use components/ui/ProgressBar", () => {
    const offenders = walk(ROOT)
      .map((p) => p.slice(ROOT.length + 1).replaceAll("\\", "/"))
      .filter((rel) => !ALLOWED.has(rel))
      .filter((rel) => readFileSync(join(ROOT, rel), "utf8").includes('role="progressbar"'));
    expect(offenders).toEqual([]);
  });
});
