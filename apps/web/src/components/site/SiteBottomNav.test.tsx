import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/kalkulatory/tempo" }));

import { SiteBottomNav } from "./SiteBottomNav";

describe("SiteBottomNav", () => {
  const html = renderToStaticMarkup(<SiteBottomNav />);

  it("is a labelled nav hidden from the wide breakpoint", () => {
    expect(html).toContain('<nav aria-label="Menu strony na telefonie"');
    expect(html).toContain("wide:hidden");
  });

  it("marks the current hub with aria-current and has 44 px+ targets", () => {
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/<a(?=[^>]*href="\/kalkulatory")(?=[^>]*aria-current="page")/);
    expect(html).toContain("min-h-14");
  });

  it("keeps every hub reachable: 4 tabs plus Starty and the account links in the sheet", () => {
    for (const href of ["/poradniki", "/kalkulatory", "/plany", "/narzedzia", "/starty", "/slownik", "/tempo", "/katalog", "/blog", "/logowanie", "/app", "/roadmapa", "/pomoz"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("separates content links from account links with one divider and gives content links equal emphasis", () => {
    expect(html.match(/border-line-strong/g)).toHaveLength(1);
    expect(html).toMatch(/border-line-strong[^>]*><a[^>]*href="\/logowanie"/);
    const sheet = html.slice(html.indexOf("<details"));
    expect(sheet).not.toMatch(/<a[^>]*text-muted/);
    expect(sheet).toContain("bg-surface");
  });

  it("titles the sheet and groups content links under Odkrywaj and O Wydolni", () => {
    const sheet = html.slice(html.indexOf("<details"));
    expect(sheet).toContain("Więcej na stronie");
    expect(sheet.indexOf("Odkrywaj")).toBeLessThan(sheet.indexOf('href="/starty"'));
    expect(sheet.indexOf("O Wydolni")).toBeGreaterThan(sheet.indexOf('href="/blog"'));
    expect(sheet.indexOf("O Wydolni")).toBeLessThan(sheet.indexOf('href="/roadmapa"'));
    expect(sheet.match(/Odkrywaj/g)).toHaveLength(1);
  });

  it("ends the sheet with the theme switch", () => {
    expect(html).toContain("<fieldset");
    expect(html.indexOf("<fieldset")).toBeGreaterThan(html.indexOf('href="/app"'));
  });
});
