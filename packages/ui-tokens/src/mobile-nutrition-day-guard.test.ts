import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard for the phone nutrition day (#1137): summary first, then the add row, then meals; rarely used parts
// (own foods, settings, export) folded under "Więcej"; every add-row action is a labelled 44 pt button.
const ROOT = join(__dirname, "../../../apps/mobile/src");
const day = readFileSync(join(ROOT, "components/nutrition/NutritionDay.tsx"), "utf8");
const addMeal = readFileSync(join(ROOT, "components/nutrition/AddMeal.tsx"), "utf8");
const disclosure = readFileSync(join(ROOT, "components/ui/Disclosure.tsx"), "utf8");

function at(text: string, needle: string): number {
  const i = text.indexOf(needle);
  expect(i, needle).toBeGreaterThan(-1);
  return i;
}

describe("phone nutrition day layout", () => {
  it("orders summary → add row → meals → add meal form", () => {
    const summary = at(day, "<ProgressMeter");
    const row = at(day, 'accessibilityLabel={t("nutrition.addRow.label")}');
    const meals = at(day, "<MealsSection");
    const form = at(day, "<AddMeal\n");
    expect(summary).toBeLessThan(row);
    expect(row).toBeLessThan(meals);
    expect(meals).toBeLessThan(form);
  });

  it("shows the three macros as bars, with the carbs target as a range", () => {
    expect(day).toContain("<MacroBars");
    expect(day).toMatch(/targetText: carbsTargetLabel\(target\.macros\.carbsRangeG/);
  });

  it("folds own foods, settings and export under one 'Więcej' disclosure at the end", () => {
    const more = at(day, 'label={t("nutrition.moreTitle")}');
    for (const part of ["<MyFoods", "<ExportCard", 't("nutrition.settings.edit")']) expect(at(day, part)).toBeGreaterThan(more);
    expect(at(day, "<WeekCard")).toBeLessThan(more);
    // own foods are no longer a step of the add form
    expect(addMeal).not.toContain("<MyFoods");
    expect(addMeal).not.toMatch(/"quick", "foods"\]/);
  });

  it("the add row opens a real step (or copies yesterday) instead of only scrolling", () => {
    for (const action of ['openAdd("search")', 'openAdd("search", true)', 'openAdd("quick")', 'openAdd("templates")', "copyYesterday()"]) {
      expect(day).toContain(action);
    }
    expect(addMeal).toContain("if (request.scan) setScanner(true);");
  });

  it("the disclosure says whether it is open to screen readers and keeps a 44 pt target", () => {
    expect(disclosure).toContain("accessibilityState={{ expanded: open }}");
    expect(disclosure).toContain("minHeight: layout.touch");
  });
});
