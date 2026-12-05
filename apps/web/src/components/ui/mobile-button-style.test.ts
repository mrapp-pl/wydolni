import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const button = readFileSync(join(__dirname, "../../../../mobile/src/components/ui/Button.tsx"), "utf8");

// The mobile Button follows `button-styles.ts` on the web: pill shape, secondary = soft `lane` fill without outline.
describe("mobile shared Button matches the web button language", () => {
  it("is a pill with the 44 px touch height", () => {
    expect(button).toMatch(/borderRadius: radius\.pill/);
    expect(button).toMatch(/minHeight: layout\.touch/);
  });

  it("secondary uses the lane fill and no outline", () => {
    expect(button).toMatch(/variant === "secondary" \? c\.lane/);
    expect(button).not.toMatch(/borderWidth/);
  });

  it("danger is text only in the danger colour, never the brand accent", () => {
    expect(button).toMatch(/variant === "danger" \? "bad"/);
  });
});
