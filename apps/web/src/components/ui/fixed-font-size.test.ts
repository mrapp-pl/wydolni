import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Font sizes must follow the user's browser setting: rem/clamp(), never fixed px (WCAG 1.4.4).
describe("components/ui font sizes", () => {
  it("has no text-[Npx] classes", () => {
    const dir = __dirname;
    const offenders = readdirSync(dir)
      .filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts") && !f.endsWith(".test.tsx"))
      .filter((f) => /text-\[\d+(\.\d+)?px\]/.test(readFileSync(join(dir, f), "utf8")));
    expect(offenders).toEqual([]);
  });
});
