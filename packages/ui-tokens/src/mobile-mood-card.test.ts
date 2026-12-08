import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard: the phone mood card is own health data (consent-gated like the web one), ignores double taps
// and shows an inline error when the save fails.
const ROOT = join(__dirname, "../../../apps/mobile/src");

describe("mobile MoodCard", () => {
  const card = readFileSync(join(ROOT, "components/plan/MoodCard.tsx"), "utf8");
  const today = readFileSync(join(ROOT, "app/(tabs)/index.tsx"), "utf8");

  it("guards double taps and shows common.saveError", () => {
    expect(card).toContain("if (saving) return;");
    expect(card).toContain('t("common.saveError")');
    expect(card).toMatch(/catch \{/);
  });

  it("is rendered on Today only with the health-data rows (consent) and not for runner-only mode", () => {
    expect(today).toMatch(/data\.wellnessRows && mode !== "runner" \? <MoodCard/);
  });
});
