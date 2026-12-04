import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteFooter } from "./SiteFooter";
import { ThemeSwitch } from "./ThemeSwitch";


describe("ThemeSwitch", () => {
  const html = renderToStaticMarkup(<ThemeSwitch labels={{ label: "Motyw", system: "Systemowy", light: "Jasny", dark: "Ciemny" }} />);

  it("is a labelled radio group with three options and the system one checked on the server", () => {
    expect(html).toContain("<fieldset");
    expect(html).toContain(">Motyw</legend>");
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html).toMatch(/value="system"[^>]*checked|checked=""[^>]*value="system"/);
    expect(html.match(/checked=""/g)).toHaveLength(1);
  });

  it("is hidden in print and keeps 44 px touch targets", () => {
    expect(html).toContain("print:hidden");
    expect(html).toContain("pointer-coarse:min-h-11");
  });

  it("appears in the public footer", () => {
    expect(renderToStaticMarkup(<SiteFooter />)).toContain('type="radio"');
  });
});
