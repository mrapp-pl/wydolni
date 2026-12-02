import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DISTANCE_IN_TIME_MINUTES, PACE_TABLE_DISTANCES, distanceInTimeSlug } from "@wydolni/core/pace-table";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

describe("/tabela-tempa hub", () => {
  const html = renderToStaticMarkup(<Page />);

  it("has a canonical URL pointing at itself", () => {
    expect(String(metadata.alternates?.canonical)).toMatch(/\/tabela-tempa$/);
  });

  it("links to every distance page and every 'how many km' page", () => {
    for (const d of PACE_TABLE_DISTANCES) expect(html).toContain(`href="/tabela-tempa/${d.slug}"`);
    for (const m of DISTANCE_IN_TIME_MINUTES) expect(html).toContain(`href="/tabela-tempa/${distanceInTimeSlug(m)}"`);
  });

  it("links to the 400 m rep-time table", () => {
    expect(html).toContain('href="/tabela-tempa/czasy-na-400-m"');
  });

  it("has ItemList and BreadcrumbList JSON-LD", () => {
    expect(html).toContain("ItemList");
    expect(html).toContain("BreadcrumbList");
  });

  it("is in the sitemap", () => {
    expect(sitemap().some((e) => e.url.endsWith("/tabela-tempa"))).toBe(true);
  });
});
