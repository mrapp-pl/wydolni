import { describe, expect, it } from "vitest";
import { t } from "./index";

describe("weekly average lines say how many days they used", () => {
  it("with a target", () => {
    expect(t("nutrition.weekSummary.avgKcal", { kcal: "2 100", target: "2 200", days: 4, total: 7 })).toBe(
      "Średnio 2 100 kcal dziennie (cel 2 200 kcal; na podstawie 4 z 7 dni z wpisami)",
    );
  });
  it("without a target", () => {
    expect(t("nutrition.weekSummary.avgKcalNoTarget", { kcal: "2 100", days: 3, total: 7 })).toBe(
      "Średnio 2 100 kcal dziennie (na podstawie 3 z 7 dni z wpisami)",
    );
  });
});
