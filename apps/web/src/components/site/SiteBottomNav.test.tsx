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
});
