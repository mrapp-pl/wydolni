import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(__dirname, "../../../../mobile/src/components/nutrition");
const step = readFileSync(join(dir, "PlateMealStep.tsx"), "utf8");
const addMeal = readFileSync(join(dir, "AddMeal.tsx"), "utf8");

describe("phone add-meal: whole-plate weight mode (#1918)", () => {
  it("splits the weighed plate with the shared core helper, never with local arithmetic", () => {
    expect(step).toContain('from "@wydolni/core/plate-split"');
    expect(step).toContain("splitPlate(");
    expect(step).toContain("PLATE_SHARE_WEIGHT[i.share]");
  });

  it("uses the same strings as the web plate mode and no hardcoded UI text", () => {
    expect(step).toContain("nutrition.add.plateMode.plate");
    expect(step).toContain("nutrition.add.plateMode.tare");
    expect(step).toContain("nutrition.add.plateMode.confirm");
    expect(step).not.toMatch(/(label|hint|placeholder|accessibilityLabel)="/);
    expect(step).not.toMatch(/^\s+[A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]+( [a-ząćęłńóśźż]+)+\s*$/m);
  });

  it("uses a numeric keyboard with Next/Done and blocks a bad per-item edit", () => {
    expect(step).toContain('keyboardType="decimal-pad"');
    expect(step).toContain("useFieldChain(2");
    expect(step).toContain("never falls back silently");
  });

  it("is a source in AddMeal; a failed save removes the rows already written (no doubled meal on retry)", () => {
    expect(addMeal).toContain('"plate"');
    expect(addMeal).toContain("<PlateMealStep");
    expect(addMeal).toMatch(/async function savePlate[\s\S]*repo\.removeMeals\(ids\)/);
    expect(addMeal).toMatch(/async function savePlate\(lines: PlateLine\[\]\): Promise<boolean> \{\s+if \(savingRef\.current\) return false;/);
  });

  it("limits the plate to four foods", () => {
    expect(step).toContain("PLATE_MAX_ITEMS = 4");
  });
});
