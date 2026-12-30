import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HubPage from "../page";
import Page, { metadata } from "./page";

describe("/tabela-tempa/kadencja-i-dlugosc-kroku", () => {
  const html = renderToStaticMarkup(<Page />);

  it("renders the 8 × 5 grid with golden values", () => {
    expect(html.match(/<tr /g)).toHaveLength(9); // 8 paces + header
    expect(html).toContain("5:00");
    expect(html).toContain(">118<"); // 5:00/km at 170 spm
    expect(html).toContain("170 kroków/min");
    expect(html).not.toMatch(/\d:60/);
  });

  it("has a caption, FAQPage + breadcrumb JSON-LD, canonical URL and a link to the metronome", () => {
    expect(html).toContain("<caption");
    for (const type of ["FAQPage", "BreadcrumbList"]) expect(html).toContain(`"@type":"${type}"`);
    expect(html).toContain("/narzedzia/metronom-biegowy");
    expect(String(metadata.alternates?.canonical)).toContain("/tabela-tempa/kadencja-i-dlugosc-kroku");
  });

  it("is linked from the pace tables hub", () => {
    expect(renderToStaticMarkup(<HubPage />)).toContain('href="/tabela-tempa/kadencja-i-dlugosc-kroku"');
  });

  it("makes no claim about a correct or ideal cadence and keeps the description ≤ 160 chars", () => {
    expect(html).not.toMatch(/idealn|optymaln/i);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
  });
});
