import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("ImportCard — pole dotyku", () => {
  it("link „Otwórz” w wynikach importu ma co najmniej 44 px wysokości (min-h-11)", () => {
    const src = readFileSync(join(__dirname, "ImportCard.tsx"), "utf8");
    const link = src.match(/<Link href=\{`\/app\/dziennik\/\$\{r\.id\}`\}[^>]*>/);
    expect(link).not.toBeNull();
    expect(link?.[0]).toContain("min-h-11");
  });
});
