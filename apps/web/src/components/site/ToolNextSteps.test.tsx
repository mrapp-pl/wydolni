import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let mockPath = "/narzedzia/sztafeta";
vi.mock("next/navigation", () => ({ usePathname: () => mockPath }));

import { t } from "@wydolni/ui-tokens/i18n";
import { NEXT_LINKS, type NextId } from "@/lib/tool-next";
import { CalcSuggestLink } from "./CalcSuggestLink";
import { ToolNextSteps } from "./ToolNextSteps";

const labels = Object.fromEntries((Object.keys(NEXT_LINKS) as NextId[]).map((id) => [id, t(`calc.toolNext.${id}`)])) as Record<NextId, string>;
const render = () => renderToStaticMarkup(<ToolNextSteps title={t("calc.toolNext.title")} labels={labels}><CalcSuggestLink /></ToolNextSteps>);

describe("ToolNextSteps", () => {
  it("renders a labelled nav with 2+ links, a heading, the suggest link and print:hidden", () => {
    mockPath = "/narzedzia/sztafeta";
    const html = render();
    expect(html).toContain("print:hidden");
    expect(html).toContain('aria-labelledby="tool-next-heading"');
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html.match(/href="\//g)!.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain("Brakuje kalkulatora? Zaproponuj");
  });

  it("renders nothing on the /narzedzia index", () => {
    mockPath = "/narzedzia";
    expect(render()).toBe("");
  });
});
