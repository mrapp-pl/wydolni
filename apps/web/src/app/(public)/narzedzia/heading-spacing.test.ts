import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Visual-test finding: the "all tools by moment" heading used a negative bottom margin and touched the first disclosure.
describe("/narzedzia hub heading spacing", () => {
  it("does not pull the 'all tools' heading into the list with a negative margin", () => {
    const src = readFileSync(join(__dirname, "page.tsx"), "utf8");
    expect(src).not.toMatch(/-mb-\d+[^>]*>\{t\("calc\.index\.toolsAllTitle"\)\}/);
  });
});
