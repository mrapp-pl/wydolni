import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteHeader } from "./SiteHeader";

describe("SiteHeader", () => {
  it("link z logo ma obszar dotyku co najmniej 44 px (min-h-11)", () => {
    const html = renderToStaticMarkup(<SiteHeader />);
    const logoLink = html.match(/<a[^>]*href="\/"[^>]*>/)?.[0] ?? "";
    expect(logoLink).toContain("min-h-11");
  });
});
