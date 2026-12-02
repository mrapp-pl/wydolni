import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { generateMetadata } from "./page";

describe("/tabela-tempa/czasy-na-400-m", () => {
  const html = renderToStaticMarkup(<Page />);

  it("has a canonical URL pointing at itself", () => {
    expect(String(generateMetadata().alternates?.canonical)).toMatch(/\/tabela-tempa\/czasy-na-400-m$/);
  });

  it("renders a captioned table with the 4:30 row computed in core", () => {
    expect(html).toContain("<caption");
    expect(html).toContain("4:30");
    expect(html).toContain("1:48");
  });

  it("has a copy button, FAQPage and BreadcrumbList JSON-LD", () => {
    expect(html).toContain("Skopiuj tabelę");
    expect(html).toContain("FAQPage");
    expect(html).toContain("BreadcrumbList");
  });

  it("is in the sitemap", () => {
    expect(sitemap().some((e) => e.url.endsWith("/tabela-tempa/czasy-na-400-m"))).toBe(true);
  });
});
