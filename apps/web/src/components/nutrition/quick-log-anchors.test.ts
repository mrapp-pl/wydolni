import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = __dirname;
const read = (f: string) => readFileSync(join(dir, f), "utf8");

describe("nutrition quick-log row anchors", () => {
  const screen = read("NutritionScreen.tsx");
  const targets: Record<string, string> = { meals: "MealsCard.tsx", water: "WaterCard.tsx", wellness: "WellnessCard.tsx" };
  for (const [id, file] of Object.entries(targets)) {
    it(`#${id} is linked from the row and exists on its card`, () => {
      expect(screen).toContain(`href: "#${id}"`);
      expect(read(file)).toContain(`<Card id="${id}"`);
    });
  }
});
