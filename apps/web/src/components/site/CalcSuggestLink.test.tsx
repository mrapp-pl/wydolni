import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CALC_SUGGEST_URL } from "@/lib/feedback-links";
import { CalcSuggestLink } from "./CalcSuggestLink";
import { NotFoundContent } from "./NotFoundContent";

describe("CalcSuggestLink", () => {
  it("otwiera szablon w nowej karcie z noopener i mówi o koncie GitHub", () => {
    const html = renderToStaticMarkup(<CalcSuggestLink />);
    expect(html).toContain(`href="${CALC_SUGGEST_URL}"`);
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Brakuje kalkulatora? Zaproponuj");
    expect(html).toContain("konta na GitHubie");
  });

  it("jest też na stronie 404", () => {
    expect(renderToStaticMarkup(<NotFoundContent />)).toContain(CALC_SUGGEST_URL);
  });
});
