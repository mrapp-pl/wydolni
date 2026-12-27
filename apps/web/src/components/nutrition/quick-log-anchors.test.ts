import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MEAL_FOCUS_HREF, wantsMealFocus } from "./focus-link";

const read = (f: string) => readFileSync(join(__dirname, f), "utf8");

describe("nutrition quick-log row anchors", () => {
  const screen = read("NutritionScreen.tsx");
  const targets: [id: string, file: string, markup: string][] = [
    ["water", "WaterCard.tsx", '<Card id="water"'],
    ["waga", "WellnessCard.tsx", '<Field id="waga"'],
    ["sen", "WellnessCard.tsx", '<Field id="sen"'],
  ];
  for (const [id, file, markup] of targets) {
    it(`#${id} is linked from the row and exists on the screen`, () => {
      expect(screen).toContain(`href: "#${id}"`);
      expect(read(file)).toContain(markup);
    });
  }

  it("the meal chip asks for the add-meal form", () => {
    expect(screen).toContain("quickActions(mealFocusHref(params.toString()))");
    expect(wantsMealFocus(new URL(MEAL_FOCUS_HREF, "https://example.test").searchParams.get("focus"))).toBe(true);
  });

  it("links from the balance card have their targets on the screen", () => {
    const card = read("DayTargetCard.tsx");
    for (const id of ["wellness", "dane-do-wyliczen"]) {
      expect(card).toContain(`"#${id}"`);
      expect(screen).toContain(`id="${id}"`);
    }
  });
});
