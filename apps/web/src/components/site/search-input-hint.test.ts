import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sources(p, out);
    else if (p.endsWith(".tsx") && !p.endsWith(".test.tsx")) out.push(p);
  }
  return out;
}

describe("search inputs", () => {
  it("every type=search input sets enterKeyHint=search so phones show a search key", () => {
    const missing: string[] = [];
    let found = 0;
    for (const file of sources(ROOT)) {
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/<input\b[^>]*?type="search"[^>]*?\/?>/g)) {
        found += 1;
        if (!/enterKeyHint="search"/.test(m[0])) missing.push(file.replace(ROOT, "src"));
      }
    }
    expect(found).toBeGreaterThanOrEqual(5);
    expect(missing).toEqual([]);
  });
});
