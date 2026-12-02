import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "./page";
import Page from "./page";

describe("/tabela-tempa/m-s-na-min-km", () => {
  const html = renderToStaticMarkup(<Page />);

  it("lists 2.0–7.0 m/s in 0.1 steps (51 rows) with golden values and no 4:60-style times", () => {
    expect(html.match(/<tr /g)).toHaveLength(52); // 51 rows + header
    expect(html).toContain("2,0");
    expect(html).toContain("7,0");
    expect(html).toContain("5:33"); // 3.0 m/s
    expect(html).toContain("10,8"); // 3.0 m/s in km/h
    expect(html).not.toMatch(/\d:60/);
  });

  it("has a caption, ItemList + FAQPage + breadcrumb JSON-LD and a canonical URL", () => {
    expect(html).toContain("<caption");
    for (const type of ["ItemList", "FAQPage", "BreadcrumbList"]) expect(html).toContain(`"@type":"${type}"`);
    expect(String(metadata.alternates?.canonical)).toContain("/tabela-tempa/m-s-na-min-km");
  });

  it("links to the km/h converter and the speed calculator", () => {
    expect(html).toContain('href="/tabela-tempa/km-h-na-min-km"');
    expect(html).toContain('href="/kalkulatory/min-km-na-km-h"');
  });

  it("keeps the meta description within 160 characters", () => {
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
  });
});
