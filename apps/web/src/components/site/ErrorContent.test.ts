import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The secondary link must use the shared button classes, not a hand-copied class string that drifts.
describe("ErrorContent", () => {
  const src = readFileSync(join(__dirname, "ErrorContent.tsx"), "utf8");

  it("builds the secondary link from buttonClasses", () => {
    expect(src).toContain('buttonClasses("secondary", "md")');
  });

  it("has no hand-copied button classes", () => {
    expect(src).not.toMatch(/rounded-pill bg-lane/);
  });
});
