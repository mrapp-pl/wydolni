import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { DaylightCalc } from "./DaylightCalc";
import { calcExample } from "./examples";
import { CALCULATORS } from "./registry";

describe("kalkulator światła dziennego", () => {
  it("jest w rejestrze pod /kalkulatory/swiatlo-dzienne-bieg", () => {
    expect(CALCULATORS.find((c) => c.id === "daylight")?.slug).toBe("swiatlo-dzienne-bieg");
  });

  it("przykład liczy ten sam helper (Warszawa 21.12: wschód 7:4x, zachód 15:2x)", () => {
    const example = calcExample("daylight");
    expect(example).toMatch(/7:4\d/);
    expect(example).toMatch(/15:2\d/);
  });

  it("na serwerze pokazuje pusty stan, listę miast i nie prosi o lokalizację", () => {
    const html = renderToStaticMarkup(<DaylightCalc />);
    expect(html).toContain(t("calc.calculators.daylight.empty"));
    expect(html).toContain("Warszawa");
    expect(html).toContain("Zielona Góra");
    expect(html).not.toMatch(/geolocation/i);
  });

  it("teksty nazywają godziny orientacyjnymi", () => {
    expect(tc("calc.calculators.daylight.caveats")).toMatch(/orientacyjn/i);
  });
});
