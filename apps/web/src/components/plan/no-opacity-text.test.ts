import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// WCAG 1.4.3: dimming a whole row/button with opacity drops text below 4.5:1. State is conveyed by
// line-through / background instead (#1418).
describe("PlanView — skipped days", () => {
  it("does not dim skipped days with opacity-*", () => {
    const src = readFileSync(join(__dirname, "PlanView.tsx"), "utf8");
    expect(src).not.toMatch(/skipped\s*\?\s*"[^"]*opacity-/);
  });
});
