import { describe, expect, it } from "vitest";
import { t } from "./index";

describe("cadence unit", () => {
  it("journal uses the same unit as the cadence calculator", () => {
    expect(t("journal.unitSuffix.spm")).toBe("kroków/min");
    expect(t("journal.unitSuffix.spm")).toBe(t("calc.calculators.cadence.unitSpm"));
  });
});
