import { describe, expect, it } from "vitest";
import { t } from "./index";

// Mobile calculators show a computed example in the empty state (labelled, not a result); the labels must exist for each tool.
describe("calculator empty-state example copy", () => {
  it("has a label and description for every tool that shows an example on the phone", () => {
    expect(t("calc.hub.featured.pace.example")).not.toBe("");
    expect(t("calc.hub.featured.predict.example")).not.toBe("");
    expect(t("calc.hub.featured.trainingPaces.example")).not.toBe("");
    expect(t("calc.hub.featured.gels.example")).not.toBe("");
    expect(t("calc.hub.exampleLabel")).toBe("Przykład");
    expect(t("calc.common.advanced")).toBe("Więcej opcji");
  });
});
