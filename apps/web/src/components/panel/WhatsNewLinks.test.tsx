import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WhatsNewLinks, WhatsNewSidebarLinks } from "./WhatsNewLinks";

describe("WhatsNewLinks", () => {
  it("links to the changelog and the roadmap without a dot before the client reads storage", () => {
    const html = renderToStaticMarkup(<WhatsNewLinks />);
    expect(html).toContain('href="/zmiany"');
    expect(html).toContain('href="/roadmapa"');
    expect(html).not.toContain("nowości");
  });

  it("renders the same links in the wide-screen menu", () => {
    const html = renderToStaticMarkup(<WhatsNewSidebarLinks />);
    expect(html).toContain('href="/zmiany"');
    expect(html).toContain('href="/roadmapa"');
  });
});
