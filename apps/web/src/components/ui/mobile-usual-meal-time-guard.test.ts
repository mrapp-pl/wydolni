import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// #2206 on the phone: the add form pre-fills the usual time for another day through the core helper, follows the type
// until the field is edited, and explains the pre-filled value.
const read = (p: string) => readFileSync(new URL(`../../../../mobile/src/${p}`, import.meta.url), "utf8");

describe("phone add meal: usual time", () => {
  const src = read("components/nutrition/AddMeal.tsx");
  it("uses usualMealTime from core only while the field is untouched and empty", () => {
    expect(src).toContain('const usualTime = timeTouched || timeText !== "" ? "" : usualMealTime(samples, mealType, data.day);');
    expect(src).toContain("const eatenAt = mealTimeToIso(data.day, timeValue);");
    expect(src).toContain("setTimeTouched(true);");
  });
  it("shows the 'typowa pora' hint for a pre-filled value", () => {
    expect(src).toContain('hint={usualTime ? t("nutrition.add.timeUsual") : t("nutrition.add.timeHint")}');
  });
});
