import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Since Expo SDK 58 `href: null` closes a tab route: plan, races and goals opened Today instead.
const src = readFileSync(join(__dirname, "../../../apps/mobile/src/app/(tabs)/_layout.tsx"), "utf8");

describe("phone tabs: routes without a button stay open", () => {
  it("does not use href: null", () => {
    expect(src.replace(/\/\*\*[\s\S]*?\*\//g, "")).not.toMatch(/href:\s*null/);
  });
  it.each(["plan", "cele", "starty"])("%s has no button, but has a way back", (name) => {
    expect(src).toMatch(new RegExp(`name="${name}"[^\\n]*\\.\\.\\.SUBSCREEN`));
  });
});
