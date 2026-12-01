import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

describe("ukryte pola pliku", () => {
  it("pole pliku ukryte wizualnie (sr-only) nie jest osobnym punktem Tab", () => {
    const bad: string[] = [];
    for (const file of sources(__dirname, { tsxOnly: true, includeTests: true })) {
      for (const m of readFileSync(file, "utf8").matchAll(/<input\b[^>]*type="file"[^>]*\/?>/g)) {
        if (m[0].includes("sr-only") && !m[0].includes("tabIndex={-1}")) bad.push(file);
      }
    }
    expect(bad).toEqual([]);
  });
});
