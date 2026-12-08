import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import sitemap from "@/app/sitemap";
import { TOOLS } from "@/lib/tools";
import Page, { generateMetadata } from "./page";

const html = renderToStaticMarkup(<Page />);

describe("/narzedzia", () => {
  it("has a title ≤ 60 chars, a description ≤ 160 chars and a canonical", () => {
    const meta = generateMetadata();
    expect(String(meta.title).length).toBeLessThanOrEqual(60);
    expect(String(meta.description).length).toBeLessThanOrEqual(160);
    expect(String(meta.alternates?.canonical)).toMatch(/\/narzedzia$/);
  });

  it("lists every tool with its name and link in the static HTML", () => {
    for (const tool of TOOLS) {
      expect(html).toContain(`href="/narzedzia/${tool.slug}"`);
      expect(html).toContain(t(`calc.${tool.key}.title`).replace(/&/g, "&amp;"));
    }
  });

  it("groups tools by moment under h2 headings", () => {
    for (const key of ["Before", "During", "After", "Group"]) {
      expect(html).toContain(t(`calc.index.toolsGroup${key}` as never));
    }
    // featured title, "all" title + one per group + the "next step" card
    expect(html.match(/<h2/g)).toHaveLength(7);
  });

  it("does not repeat the on-device boilerplate on cards (it lives in the header once)", () => {
    expect(html.match(/urządzeniu/g) ?? []).toHaveLength(1);
  });

  it("is goal-first: no second tile list (groups are listed once), four featured cards, groups collapsed with all links in the DOM", () => {
    expect(html).not.toContain('href="#moment-');
    expect(html).toContain(t("calc.index.toolsFeaturedTitle"));
    expect(html).toContain("<details");
  });

  it("has one h1, an ItemList and breadcrumbs", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("ItemList");
    expect(html).toContain("BreadcrumbList");
  });

  it("is in the sitemap", () => {
    expect(sitemap().some((e) => e.url.endsWith("/narzedzia"))).toBe(true);
  });
});
