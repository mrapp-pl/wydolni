import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// #2243 on the phone: the week card says "tomorrow" when only today's open day is missing (never "Zapisz jeszcze 0 dni").
describe("phone week card while today is open", () => {
  it("checks waitsForToday before the 'log N more days' line", () => {
    const src = readFileSync(new URL("../../../../mobile/src/components/nutrition/WeekCard.tsx", import.meta.url), "utf8");
    const tomorrow = src.indexOf('t("nutrition.weekSummary.tomorrow"');
    const more = src.indexOf('t("nutrition.weekSummary.notEnoughMore"');
    expect(src).toContain("current.waitsForToday");
    expect(tomorrow).toBeGreaterThan(-1);
    expect(tomorrow).toBeLessThan(more);
  });
});
