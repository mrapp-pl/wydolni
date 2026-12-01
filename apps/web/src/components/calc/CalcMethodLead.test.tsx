// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { CalcArticle, CalcMethodLead } from "./CalcArticle";
import { CALCULATORS } from "./registry";

describe("„Jak to liczymy” widoczne bez rozwijania (#240)", () => {
  it.each(CALCULATORS.map((c) => [c.id, c] as const))("%s: pierwszy akapit metody jest w CalcMethodLead, nie dubluje się w szczegółach", (_id, entry) => {
    const first = tc(`calc.calculators.${entry.id}.method`).split("\n\n")[0]!;
    const lead = renderToStaticMarkup(<CalcMethodLead entry={entry} />);
    const article = renderToStaticMarkup(<CalcArticle entry={entry} />);
    expect(lead).toContain(t("calc.common.method"));
    expect(lead).toContain(first.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;").replace(/</g, "&lt;").replace(/>/g, "&gt;"));
    expect(article).not.toContain(first.slice(0, 40).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;"));
  });
});
