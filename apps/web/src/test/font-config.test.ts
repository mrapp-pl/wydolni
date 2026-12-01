import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Figtree jest fontem zmiennym: lista `weight` zwielokrotnia reguły @font-face (CSS rośnie bez zysku).
describe("czcionka Figtree w layout.tsx", () => {
  const source = readFileSync(join(process.cwd(), "src/app/layout.tsx"), "utf8");
  const config = source.slice(source.indexOf("Figtree({"), source.indexOf("});", source.indexOf("Figtree({")));

  it("nie wylicza wag (jedna reguła na podzbiór)", () => {
    expect(config).not.toMatch(/weight\s*:/);
  });

  it("używa font-display: swap", () => {
    expect(config).toMatch(/display:\s*"swap"/);
  });
});
