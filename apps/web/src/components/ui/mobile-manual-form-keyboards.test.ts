import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("mobile manual workout form keyboards", () => {
  const text = readFileSync(join(__dirname, "../../../../mobile/src/components/journal/ManualForm.tsx"), "utf8");
  const field = (label: string) => text.match(new RegExp(`<Field[^>]*${label}[^>]*>`))?.[0] ?? "";

  it.each(["date", "time"])("%s field sets a numeric keyboard with punctuation", (name) => {
    expect(field(`journal.manual.${name}"`)).toContain("keyboardType={DIGITS_WITH_PUNCTUATION}");
  });

  it("does not use the iOS-only keyboard type directly", () => {
    expect(text).not.toContain('keyboardType="numbers-and-punctuation"');
  });
});
