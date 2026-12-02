import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("StartCardTool — pole dotyku", () => {
  it("link do torby startowej ma co najmniej 44 px wysokości (min-h-11)", () => {
    const src = readFileSync(join(__dirname, "StartCardTool.tsx"), "utf8");
    const link = src.match(/<Link href="\/narzedzia\/torba-startowa"[^>]*>/);
    expect(link).not.toBeNull();
    expect(link?.[0]).toContain("min-h-11");
  });
});
