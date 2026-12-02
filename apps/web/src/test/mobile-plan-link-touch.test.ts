import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The catalog link on a mobile plan day is small text; its pressable area must be at least layout.touch (44 px) tall
// through minHeight, not a hitSlop that adds up to less than that.
const src = readFileSync(new URL("../../../mobile/src/components/plan/PlanDayItem.tsx", import.meta.url), "utf8");
const link = src.slice(src.indexOf('accessibilityRole="link"'), src.indexOf("</Pressable>"));

describe("mobile plan day catalog link", () => {
  it("has a 44 px minimum height", () => {
    expect(link).toContain("minHeight: layout.touch");
  });
  it("does not rely on hitSlop", () => {
    expect(link).not.toContain("hitSlop");
  });
});
