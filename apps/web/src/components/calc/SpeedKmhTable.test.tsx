import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { SpeedCalc, SpeedKmhTable, TreadmillGoalsTable } from "./SpeedCalc";

describe("tabela prędkość bieżni → tempo", () => {
  const html = renderToStaticMarkup(<SpeedKmhTable />);

  it("ma nagłówek H2, caption i złote wartości (10 km/h = 6:00, 12 km/h = 5:00)", () => {
    expect(html).toContain("<h2");
    expect(html).toContain("<caption");
    expect(html).toContain("6:00");
    expect(html).toContain("5:00");
  });

  it("nie pokazuje „:60” i linkuje do kalkulatorów bieżni", () => {
    expect(html).not.toMatch(/\d:60/);
    expect(html).toContain('href="/kalkulatory/nachylenie-biezni"');
    expect(html).toContain('href="/kalkulatory/okrazenia-biezni"');
  });

  it("opis meta kalkulatora ma najwyżej 160 znaków", () => {
    expect(t("calc.calculators.speed.description").length).toBeLessThanOrEqual(160);
  });
});

describe("tabela „Cele na bieżni”", () => {
  const html = renderToStaticMarkup(<TreadmillGoalsTable />);

  it("ma H2 z frazą, caption i wartości z core (10 km w 1:00:00 = 10,0 km/h i 6:00; 10 km w 50:00 = 12,0 i 5:00)", () => {
    expect(html).toContain("<h2");
    expect(html).toContain("Cele na bieżni");
    expect(html).toContain("<caption");
    expect(html).toContain("1:00:00");
    expect(html).toContain("10,0");
    expect(html).toContain("12,0");
    expect(html).toContain("6:00");
  });

  it("obejmuje 5 km, 10 km i półmaraton, bez „:60”, z linkami do /tempo i nachylenia bieżni", () => {
    for (const d of ["5 km", "10 km", "Półmaraton"]) expect(html).toContain(d);
    expect(html).not.toMatch(/\d:60/);
    expect(html).toContain('href="/tempo"');
    expect(html).toContain('href="/kalkulatory/nachylenie-biezni"');
  });

  it("jest na stronie kalkulatora w HTML bez JS (renderowany serwerowo razem z kalkulatorem)", () => {
    const page = renderToStaticMarkup(<SpeedCalc />);
    expect(page).toContain("Cele na bieżni");
  });

  it("nie zawiera porad medycznych", () => {
    expect(html.toLowerCase()).not.toMatch(/diagnoz|leczeni|lekarz|zdrowi/);
  });
});
