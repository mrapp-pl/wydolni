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
    expect(text).toMatch(/function renderMeal\(m: Meal[,)]/); // extra flags (#2203 withTime, #2216 untimed); still one function for both views
    expect(text).toContain("onRemove={() => onRemove(m)}");
    expect(text.match(/renderMeal\(m[,)]/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it("untimed meals are listed in a separate block in meal-type order", () => {
    expect(text).toMatch(/timeline\.untimed\.map\(\(m\) => renderMeal\(m(, true)?\)\)/); // #2216 marks these rows untimed
  });
});
