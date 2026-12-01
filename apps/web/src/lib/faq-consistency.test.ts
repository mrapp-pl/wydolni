import { describe, expect, it } from "vitest";
import { CARBS_G_PER_KG } from "@wydolni/core/nutrition";
import { HEAT_SLOWDOWN } from "@wydolni/core/heat-pace";
import { tc as t } from "@wydolni/ui-tokens/i18n/content";

// FAQ kalkulatorów nie może podawać innych liczb niż kod, który opisuje (zgłoszenie #1097).
describe("FAQ kalkulatorów zgodne z core", () => {
  it("ładowanie węglowodanów: zakres g/kg jak w carboLoading", () => {
    const { min, max } = CARBS_G_PER_KG.loading;
    const a2 = t("calc.faq.carbo.a2");
    expect(a2).toContain(`${min}–${max} g/kg`);
    expect(a2).toContain("1–3 dni");
    expect(t("calc.faq.carbo.a1")).toContain("1–3 dni");
    expect(a2).not.toContain("8–12");
  });

  it("upał: maksymalne spowolnienie z tabeli HEAT_SLOWDOWN", () => {
    const maxPct = HEAT_SLOWDOWN[HEAT_SLOWDOWN.length - 1]![1];
    expect(t("calc.faq.heat.a1")).toContain(`ok. ${maxPct} %`);
  });
});
