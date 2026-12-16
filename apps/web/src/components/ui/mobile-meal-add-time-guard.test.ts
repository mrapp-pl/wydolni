import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// #2216 on the phone: untimed meals on the timeline get "Dodaj godzinę"; saving writes only eaten_at through
// updateMeal (the rest is the meal's own snapshot) and Cancel sends screen-reader focus back to the button.
const read = (p: string) => readFileSync(new URL(`../../../../mobile/src/${p}`, import.meta.url), "utf8");

describe("phone: add a time to an untimed meal", () => {
  const section = read("components/nutrition/MealsSection.tsx");
  const quick = read("components/nutrition/MealTimeQuick.tsx");

  it("offers the action only for the 'Bez godziny' rows", () => {
    expect(section).toContain("timeline.untimed.map((m) => renderMeal(m, true))");
    expect(section.match(/renderMeal\(m, true\)/g)).toHaveLength(1);
    expect(section).toContain('accessibilityLabel={t("nutrition.meals.timeline.addTimeFor", { name: m.name })}');
  });

  it("saves the meal snapshot with the new time and validates with the shared error", () => {
    expect(quick).toContain("repo.updateMeal(meal.id, { ...mealToItem(meal), day: meal.day, meal_type: meal.meal_type, eaten_at: eatenAt })");
    expect(quick).toContain('t("nutrition.add.timeInvalid")');
    expect(quick).toContain("const invalid = eatenAt === undefined || eatenAt === null;");
  });

  it("returns screen-reader focus to the button on Cancel and announces a save", () => {
    expect(section).toContain('AccessibilityInfo.sendAccessibilityEvent(host, "focus")');
    expect(section).toContain('setStatus(t("nutrition.meals.timeline.timeAdded", { name: m.name, time }))');
  });
});
