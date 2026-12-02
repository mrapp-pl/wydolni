import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "./page";
import Page from "./page";

describe("/tabela-tempa/km-h-na-min-km", () => {
  const html = renderToStaticMarkup(<Page />);

  it("lists 6–22 km/h in 0.5 steps (33 rows) with golden values and no 4:60-style times", () => {
    expect(html.match(/<tr /g)).toHaveLength(34); // 33 rows + header
    expect(html).toContain("6,0");
    expect(html).toContain("10:00");
    expect(html).toContain("22,0");
    expect(html).toContain("2:44");
    expect(html).not.toMatch(/\d:60/);
  });

  it("has a caption, ItemList + FAQPage + breadcrumb JSON-LD and a canonical URL", () => {
    expect(html).toContain("<caption");
    for (const type of ["ItemList", "FAQPage", "BreadcrumbList"]) expect(html).toContain(`"@type":"${type}"`);
    expect(String(metadata.alternates?.canonical)).toContain("/tabela-tempa/km-h-na-min-km");
  });

  it("keeps the meta description within 160 characters", () => {
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
  });
});
