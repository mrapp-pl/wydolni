import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let mockPath = "/narzedzia/sztafeta";
vi.mock("next/navigation", () => ({ usePathname: () => mockPath }));

import { ToolNextSteps } from "./ToolNextSteps";

describe("ToolNextSteps", () => {
  it("renders a labelled nav with 2+ links, a heading, the suggest link and print:hidden", () => {
    mockPath = "/narzedzia/sztafeta";
    const html = renderToStaticMarkup(<ToolNextSteps />);
    expect(html).toContain("print:hidden");
    expect(html).toContain('aria-labelledby="tool-next-heading"');
    expect(html.match(/<h2/g)).toHaveLength(1);
    expect(html.match(/href="\//g)!.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain("Brakuje kalkulatora? Zaproponuj");
  });

  it("renders nothing on the /narzedzia index", () => {
    mockPath = "/narzedzia";
    expect(renderToStaticMarkup(<ToolNextSteps />)).toBe("");
  });
});
