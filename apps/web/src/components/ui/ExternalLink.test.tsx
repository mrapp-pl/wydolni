import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { seriousViolations } from "@/test/axe";
import { ExternalLink } from "./ExternalLink";

describe("ExternalLink", () => {
  it("otwiera w nowej karcie, z bezpiecznym rel i informacją dla czytnika", () => {
    const html = renderToStaticMarkup(<ExternalLink href="https://example.org">Źródło</ExternalLink>);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Źródło");
    expect(html).toContain("(otwiera się w nowej karcie)");
  });
  it("axe: 0 naruszeń serious/critical", async () => {
    expect(await seriousViolations(<ExternalLink href="https://example.org">Źródło</ExternalLink>)).toEqual([]);
  });
});
