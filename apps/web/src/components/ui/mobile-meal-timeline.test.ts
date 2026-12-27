import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const text = readFileSync(join(__dirname, "../../../../mobile/src/components/nutrition/MealsSection.tsx"), "utf8");

describe("phone meals section: By meal / By time toggle (#1936)", () => {
  it("groups with the shared core helper and keeps the choice in memory only", () => {
    expect(text).toContain('from "@wydolni/core/meal-timeline"');
    expect(text).toContain("mealTimeline(groups.flatMap((g) => g.meals))");
    expect(text).toContain('useState<"list" | "timeline">("list")');
    expect(text).not.toMatch(/AsyncStorage|SecureStore/);
  });

  it("uses the shared strings and no hardcoded UI text", () => {
    for (const key of ["nutrition.meals.view.label", "nutrition.meals.view.timeline", "nutrition.meals.timeline.untimed", "nutrition.meals.timeline.gap"]) {
      expect(text).toContain(key);
    }
    expect(text).not.toMatch(/(label|hint|placeholder)="/);
  });

  it("both views render a meal through one function, so edit and delete-with-undo work in each", () => {
    expect(text).toContain("function renderMeal(m: Meal, where");
    expect(text).toContain("onRemove={() => onRemove(m)}");
    expect(text.match(/renderMeal\(m, "(list|timeline)"\)/g)).toHaveLength(3);
  });

  it("untimed meals are listed in a separate block in meal-type order", () => {
    expect(text).toContain("timeline.untimed.map((m) => (");
  });

  it("the list leads with the eating time and untimed meals offer 'Dodaj godzinę' (#2203, #2216)", () => {
    expect(text).toContain('title={where === "list" ? mealRowTitle(m) : m.name}');
    expect(text.match(/renderAddTime\(m\)\}/g)).toHaveLength(1);
    const quick = readFileSync(join(__dirname, "../../../../mobile/src/components/nutrition/MealTimeQuick.tsx"), "utf8");
    expect(quick).toContain("{ ...mealToItem(meal), day: meal.day, meal_type: meal.meal_type, eaten_at: eatenAt }");
  });

  it("every way to add a meal reads the time at the moment of saving (#2217, #2239)", () => {
    const add = readFileSync(join(__dirname, "../../../../mobile/src/components/nutrition/AddMeal.tsx"), "utf8");
    expect(add.match(/= readEatenAt\(\);/g)).toHaveLength(4); // form, line, plate, template
    expect(add).toContain("usual: usualMealTime(samples, mealType)");
    expect(add.match(/repo\.addMeal\(\{[^}]*eaten_at/g)).toHaveLength(add.match(/repo\.addMeal\(/g)!.length);
  });
});
