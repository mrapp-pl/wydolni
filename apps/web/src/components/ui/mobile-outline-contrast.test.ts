import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("mobile control outlines (WCAG 1.4.11)", () => {
  it("text field outline uses lineStrong, not line", () => {
    expect(read("components/ui/Field.tsx")).not.toMatch(/\bc\.line\b/);
    expect(read("components/ui/Field.tsx")).toMatch(/c\.lineStrong/);
  });

  // Checkboxes live in components/ui/Checkbox.tsx (covered by mobile-checkbox.test.ts).
  it.each([
    ["components/calc/parts.tsx", /borderColor:\s*selected \? c\.ink : c\.lineStrong/],
    ["components/nutrition/parts.tsx", /borderColor:\s*selected \? c\.ink : c\.lineStrong/],
  ])("%s outlines its control with lineStrong", (file, re) => {
    expect(read(file)).toMatch(re);
  });
});
