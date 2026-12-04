import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteFooter } from "./SiteFooter";
import { ThemeSwitch } from "./ThemeSwitch";


describe("ThemeSwitch", () => {
  const html = renderToStaticMarkup(<ThemeSwitch labels={{ label: "Motyw", system: "Systemowy", light: "Jasny", dark: "Ciemny" }} />);

  it("is a labelled radio group with three options and the system one checked on the server", () => {
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Motyw"');
    expect(html.match(/role="radio"/g)).toHaveLength(3);
    expect(html).toMatch(/aria-checked="true"[^>]*>Systemowy/);
  });

  it("is hidden in print and keeps 44 px touch targets", () => {
    expect(html).toContain("print:hidden");
    expect(html).toContain("pointer-coarse:min-h-11");
  });

  it("appears in the public footer", () => {
    expect(renderToStaticMarkup(<SiteFooter />)).toContain('role="radiogroup"');
  });
});
