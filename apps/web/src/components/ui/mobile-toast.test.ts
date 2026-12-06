import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");
const toast = readFileSync(join(root, "components/ui/Toast.tsx"), "utf8");

describe("mobile shared Toast", () => {
  it("announces to screen readers and uses a polite live region", () => {
    expect(toast).toMatch(/announceForAccessibility\(toast\.message\)/);
    expect(toast).toMatch(/accessibilityLiveRegion="polite"/);
  });
  it("respects reduced motion", () => {
    expect(toast).toMatch(/useReduceMotion\(\)/);
    expect(toast).toMatch(/if \(reduceMotion\) opacity\.setValue\(1\)/);
  });
  it("undo is a 44 pt button with a text label (not colour only)", () => {
    expect(toast).toMatch(/accessibilityRole="button"/);
    expect(toast).toMatch(/minHeight: layout\.touch/);
  });
  it("the provider wraps the root stack and the water card uses it with undo", () => {
    expect(readFileSync(join(root, "app/_layout.tsx"), "utf8")).toMatch(/<ToastProvider>/);
    expect(readFileSync(join(root, "components/nutrition/NutritionDay.tsx"), "utf8")).toMatch(/toast\.show\(\{[\s\S]*?undoLabel/);
  });
});
