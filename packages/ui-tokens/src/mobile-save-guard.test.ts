import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard: add-forms in the mobile app must guard double taps and show an error when the write fails.
const ROOT = join(__dirname, "../../../apps/mobile/src");
const FORMS: { file: string; saving: RegExp }[] = [
  { file: "components/shoes/ShoesList.tsx", saving: /disabled=\{saving\}/ },
  { file: "app/(tabs)/cele.tsx", saving: /disabled=\{saving \|\|/ },
  { file: "components/race/RaceHubScreen.tsx", saving: /disabled=\{ownSaving\}/ },
  { file: "components/nutrition/AddMeal.tsx", saving: /saving=\{saving\}/ },
];

// The add-meal steps are separate components: the buttons that submit must stay disabled while saving.
const STEPS: { file: string; saving: RegExp }[] = [
  { file: "components/nutrition/PickedFoodStep.tsx", saving: /disabled=\{p\.saving\}/ },
  { file: "components/nutrition/QuickMealStep.tsx", saving: /disabled=\{saving\}/ },
];

describe("mobile add-forms save guard", () => {
  for (const { file, saving } of FORMS) {
    const text = readFileSync(join(ROOT, file), "utf8");
    it(`${file} disables submit while saving and shows common.saveError`, () => {
      expect(text).toMatch(saving);
      expect(text).toContain('t("common.saveError")');
      expect(text).toMatch(/catch \{/);
    });
  }

  for (const { file, saving } of STEPS) {
    it(`${file} keeps its submit button disabled while saving`, () => {
      expect(readFileSync(join(ROOT, file), "utf8")).toMatch(saving);
    });
  }
});

// Water quick-add (#1804): a failed write must show an error, never be swallowed, and taps must not race.
describe("mobile water add guard", () => {
  const cards = ["components/nutrition/DayExtras.tsx", "components/nutrition/TodayFoodCard.tsx"];
  for (const file of cards) {
    it(`${file} disables water buttons while saving and shows common.saveError`, () => {
      const text = readFileSync(join(ROOT, file), "utf8");
      expect(text).toMatch(/disabled=\{(waterSaving|saving)/);
      expect(text).toContain('t("common.saveError")');
    });
  }
  it("TodayFoodCard no longer swallows addWater errors", () => {
    expect(readFileSync(join(ROOT, "components/nutrition/TodayFoodCard.tsx"), "utf8")).not.toContain("() => undefined");
  });
  it("NutritionDay hands the water card a promise so failures reach it", () => {
    expect(readFileSync(join(ROOT, "components/nutrition/NutritionDay.tsx"), "utf8")).toMatch(/onAdd=\{async \(delta\)/);
  });
});

// Mood and energy on phone Today (#1958): consent-gated, saves per tap, never swallows a failed write.
describe("mobile mood card", () => {
  const card = readFileSync(join(ROOT, "components/plan/MoodCard.tsx"), "utf8");
  it("ignores taps while saving and shows common.saveError", () => {
    expect(card).toMatch(/if \(saving\) return/);
    expect(card).toContain('t("common.saveError")');
  });
  it("is rendered on Today only when health data is available (consent)", () => {
    expect(readFileSync(join(ROOT, "app/(tabs)/index.tsx"), "utf8")).toMatch(/data\.wellnessRows \? <MoodCard/);
  });
});

// Steps week card on phone Today (#1963): consent-gated like the readiness card.
describe("mobile steps week card", () => {
  it("is rendered on Today only when health data is available (consent)", () => {
    expect(readFileSync(join(ROOT, "app/(tabs)/index.tsx"), "utf8")).toMatch(/data\.wellnessRows \? <StepsWeekCard/);
  });
});
