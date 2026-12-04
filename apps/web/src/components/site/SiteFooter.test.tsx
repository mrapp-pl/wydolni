import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteFooter } from "./SiteFooter";

const html = renderToStaticMarkup(<SiteFooter />);

describe("SiteFooter", () => {
  it("renders the extra links as a list without per-link left margins", () => {
    expect(html).not.toMatch(/\bml-6\b/);
    for (const href of ["/zmiany", "/pomoz", "/dla-klubow", "/blog/rss.xml", "/roadmapa"]) {
      expect(html).toMatch(new RegExp(`<li><a[^>]*href="${href}"`));
    }
  });

  it("keeps a 44 px tap target on every link", () => {
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links.length).toBeGreaterThan(5);
    for (const a of links) {
      if (a.includes('href="mailto') || a.includes("feedback")) continue;
      expect(a).toContain("min-h-11");
    }
  });

  it("holds the page report link in the footer style (no permanent underline)", () => {
    const link = html.match(/<a [^>]*>(?=Zgłoś błąd na tej stronie)/)?.[0] ?? "";
    expect(link).toContain("hover:underline");
    expect(link).not.toMatch(/class="[^"]*\sunderline\s/);
  });
});
