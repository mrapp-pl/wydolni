import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MILE_PACE_REVERSE_RANGE_SEC } from "@wydolni/core/pace-table";
import { generateMetadata } from "./page";
import Page from "./page";

describe("/tabela-tempa/min-mila-na-min-km", () => {
  const html = renderToStaticMarkup(<Page />);
  const meta = generateMetadata();

  it("lists 5:00–15:00 per mile in 15 s steps with golden values and no x:60 times", () => {
    const { min, max, step } = MILE_PACE_REVERSE_RANGE_SEC;
    expect(html.match(/<tr /g)).toHaveLength((max - min) / step + 1 + 1);
    expect(html).toContain("4:58"); // 8:00 per mile
    expect(html).not.toMatch(/\d:60/);
  });

  it("has caption, FAQ + breadcrumb JSON-LD and canonical URL", () => {
    expect(html).toContain("<caption");
    for (const type of ["FAQPage", "BreadcrumbList"]) expect(html).toContain(`"@type":"${type}"`);
    expect(String(meta.alternates?.canonical)).toContain("/tabela-tempa/min-mila-na-min-km");
  });

  it("cross-links to the forward table and the miles calculator", () => {
    expect(html).toContain('href="/tabela-tempa/min-km-na-min-mila"');
    expect(html).toContain('href="/kalkulatory/km-na-mile"');
  });

  it("keeps title and meta description within SEO limits", () => {
    expect(String(meta.title).length).toBeLessThanOrEqual(70);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
  });
});
