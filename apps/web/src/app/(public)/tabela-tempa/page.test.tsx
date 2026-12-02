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

describe("pace tables for 2, 9, 14, 16 and 35 km (web)", () => {
  const slugs = ["2-km", "9-km", "14-km", "16-km", "35-km"];

  it("are in the sitemap, linked from the hub and have unique titles and canonical URLs", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const { default: Page, generateMetadata } = await import("./[dystans]/page");
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    const hub = (await import("react-dom/server")).renderToStaticMarkup(((await import("./page")).default as () => never)());
    const titles = new Set<string>();
    for (const slug of slugs) {
      expect(urls).toContain(`/tabela-tempa/${slug}`);
      expect(hub).toContain(`/tabela-tempa/${slug}`);
      const m = await generateMetadata({ params: Promise.resolve({ dystans: slug }) } as never);
      expect(String(m.alternates?.canonical)).toMatch(new RegExp(`/tabela-tempa/${slug}$`));
      titles.add(String(m.title));
      const html = (await import("react-dom/server")).renderToStaticMarkup(await Page({ params: Promise.resolve({ dystans: slug }) } as never));
      expect(html).toContain("<table");
    }
    expect(titles.size).toBe(slugs.length);
  });
});
