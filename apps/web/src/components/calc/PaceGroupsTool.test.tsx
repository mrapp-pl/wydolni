import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { PaceGroupsTool } from "./PaceGroupsTool";
import { TOOLS } from "@/lib/tools";

describe("narzędzie „Grupy tempa”", () => {
  it("na starcie pokazuje pole listy, pusty stan i zdanie o prywatności", () => {
    const html = renderToStaticMarkup(<PaceGroupsTool />);
    expect(html).toContain("<textarea");
    expect(html).toContain(t("calc.paceGroups.empty"));
    expect(html).toContain(t("calc.paceGroups.privacy"));
  });

  it("pusty stan nie pokazuje przycisków wydruku i kopiowania", () => {
    const html = renderToStaticMarkup(<PaceGroupsTool />);
    expect(html).not.toContain(t("calc.paceGroups.copy"));
  });

  it("jest linkowane z huba narzędzi", () => {
    expect(TOOLS.find((x) => x.key === "paceGroups")?.slug).toBe("grupy-tempa");
  });

  it("teksty nie obiecują wysyłki ani zapisu imion", () => {
    expect(t("calc.paceGroups.privacy")).toMatch(/nie wysyłamy/i);
  });
});
