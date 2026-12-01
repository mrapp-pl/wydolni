import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { ResolutionBanner } from "./ResolutionBanner";

const texts = { text: t("site.resolution.text"), cta: t("site.resolution.cta") };

describe("ResolutionBanner (#1158)", () => {
  it("w sezonie: linia z linkiem do /postanowienie", () => {
    const html = renderToStaticMarkup(<ResolutionBanner today="2027-01-02" {...texts} />);
    expect(html).toContain('href="/postanowienie"');
  });
  it("poza sezonem: nic", () => {
    expect(renderToStaticMarkup(<ResolutionBanner today="2026-12-01" {...texts} />)).toBe("");
  });
});
