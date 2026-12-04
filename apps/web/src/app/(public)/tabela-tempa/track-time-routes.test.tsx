import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TRACK_TIME_PAGE_DISTANCES_M, trackLapsLabel, trackTimeSlug } from "@wydolni/core/track-splits";
import sitemap from "@/app/sitemap";
import { TrackTimePage, trackTimeMetadata } from "@/components/calc/TrackTimePage";
import Hub from "./page";

describe("single-distance track pages", () => {
  it.each(TRACK_TIME_PAGE_DISTANCES_M.map((m) => [m] as const))("%i m: has a route folder, canonical URL, sitemap entry and hub link", (m) => {
    const slug = trackTimeSlug(m);
    expect(existsSync(join(__dirname, slug, "page.tsx"))).toBe(true);
    expect(String(trackTimeMetadata(m).alternates?.canonical)).toMatch(new RegExp(`/tabela-tempa/${slug}$`));
    expect(sitemap().some((e) => e.url.endsWith(`/tabela-tempa/${slug}`))).toBe(true);
    expect(renderToStaticMarkup(<Hub />)).toContain(`/tabela-tempa/${slug}"`);
  });

  it("renders a captioned table with values from core, FAQPage and BreadcrumbList", () => {
    const html = renderToStaticMarkup(<TrackTimePage distanceM={1600} />);
    expect(html).toContain("<caption");
    expect(html).toContain("8:00");
    expect(html).toContain("FAQPage");
    expect(html).toContain("BreadcrumbList");
    expect(html).not.toMatch(/\d:60/);
  });

  it.each([[600, "1,5"], [1500, "3,75"], [2000, "5"], [3000, "7,5"], [3200, "8"], [5000, "12,5"], [10000, "25"]] as const)("%i m: lap count comes from core and shows in the FAQ", (m, laps) => {
    expect(trackLapsLabel(m)).toBe(laps);
    expect(renderToStaticMarkup(<TrackTimePage distanceM={m} />)).toContain(`wynosi ${laps}`);
  });

  it("has no route folder for distances outside the closed list", () => {
    const folders = readdirSync(__dirname).filter((d) => /^czasy-na-\d+-m$/.test(d)).sort();
    expect(folders).toEqual([
      "czasy-na-1000-m", "czasy-na-10000-m", "czasy-na-1500-m", "czasy-na-1600-m", "czasy-na-200-m", "czasy-na-2000-m", "czasy-na-3000-m", "czasy-na-3200-m", "czasy-na-400-m", "czasy-na-5000-m", "czasy-na-600-m", "czasy-na-800-m",
    ]);
  });
});
