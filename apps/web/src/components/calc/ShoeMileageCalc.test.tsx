import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { calcExample } from "./examples";
import { CALCULATORS } from "./registry";
import { ShoeMileageCalc } from "./ShoeMileageCalc";

describe("kalkulator przebiegu butów", () => {
  it("jest w rejestrze pod /kalkulatory/przebieg-butow", () => {
    expect(CALCULATORS.find((c) => c.id === "shoeMileage")?.slug).toBe("przebieg-butow");
  });

  it("przykład liczy ten sam helper co kalkulator (350 km, 30 km/tydz. → 300 km, 10 tyg.)", () => {
    const example = calcExample("shoeMileage");
    expect(example).toContain("300");
    expect(example).toContain("10");
  });

  it("na starcie pokazuje pusty stan i domyślny, orientacyjny limit 650 km", () => {
    const html = renderToStaticMarkup(<ShoeMileageCalc />);
    expect(html).toContain(t("calc.calculators.shoeMileage.empty"));
    expect(html).toContain('value="650"');
  });

  it("teksty nie twierdzą nic o kontuzjach ani zdrowiu i nazywają limit orientacyjnym", () => {
    const texts = [
      t("calc.calculators.shoeMileage.description"),
      tc("calc.calculators.shoeMileage.caveats"),
      t("calc.calculators.shoeMileage.limitHint", { km: 650 }),
      tc("calc.faq.shoeMileage.a1"),
      tc("calc.faq.shoeMileage.a2"),
    ].join(" ");
    expect(texts).not.toMatch(/kontuzj|uraz|zapobiega|leczy|ból/i);
    expect(texts).toMatch(/orientacyjn|przybliżen/i);
  });
});
