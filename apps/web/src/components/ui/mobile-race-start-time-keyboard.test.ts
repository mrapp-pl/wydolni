import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("mobile race hub start-time field", () => {
  const text = readFileSync(join(__dirname, "../../../../mobile/src/components/race/RaceHubScreen.tsx"), "utf8");
  const field = text.match(/<Field[^>]*races\.hub\.startTime"[^>]*>/)?.[0] ?? "";

  it("sets a digits keyboard with punctuation, no autocorrect and a 5 character limit", () => {
    expect(field).toContain("keyboardType={DIGITS_WITH_PUNCTUATION}");
    expect(field).toContain("autoCorrect={false}");
    expect(field).toContain("maxLength={5}");
  });
});
