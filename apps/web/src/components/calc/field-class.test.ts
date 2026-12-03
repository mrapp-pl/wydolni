import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fieldClass } from "./fields";

// One style for hand-rolled calculator fields, with a 44 px touch target (#1241).
describe("fieldClass", () => {
  it("has a 44 px height and the control radius token", () => {
    expect(fieldClass).toContain("min-h-11");
    expect(fieldClass).toContain("rounded-control");
    expect(fieldClass).not.toContain("rounded-md");
  });

  it("is not copied by hand in calculator components", () => {
    const files = readdirSync(__dirname).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));
    for (const f of files) {
      const src = readFileSync(join(__dirname, f), "utf8");
      expect(src, f).not.toMatch(/rounded-md border border-line bg-surface px-3/);
    }
  });
});

// `rounded-md` does not exist in our theme (radii are token-only), and inputs use the stronger border (WCAG 1.4.11).
describe("hand-rolled inputs", () => {
  it("use token radii and the strong border", () => {
    const root = join(__dirname, "..");
    for (const f of ["ui/SearchField.tsx", "ui/CodeBlock.tsx", "plan/RunWalkPanel.tsx", "plan/RunWalkIcsTool.tsx", "race/RaceStarButton.tsx"]) {
      const src = readFileSync(join(root, f), "utf8");
      expect(src, f).not.toContain("rounded-md");
      expect(src, f).not.toMatch(/border border-line bg-surface/);
    }
  });
});
