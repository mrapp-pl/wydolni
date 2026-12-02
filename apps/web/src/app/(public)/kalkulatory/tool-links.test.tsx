import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Page from "./page";
import StartBag from "../narzedzia/torba-startowa/page";

// Returns the opening tags of links whose href starts with the prefix.
function links(html: string, prefix: string): string[] {
  return [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]).filter((tag) => tag.includes(`href="${prefix}`));
}

describe("tool links touch targets", () => {
  it("/kalkulatory lists tool links as list items with a 44 px hit area", () => {
    const html = renderToStaticMarkup(Page());
    const tools = links(html, "/narzedzia/");
    expect(tools.length).toBeGreaterThan(5);
    for (const tag of tools) expect(tag).toContain("min-h-11");
    expect(html).toMatch(/<li[^>]*><a[^>]*href="\/kalkulatory\/trail"/);
  });
  it("/narzedzia/torba-startowa card link has a 44 px hit area", () => {
    const html = renderToStaticMarkup(StartBag());
    const [tag] = links(html, "/narzedzia/karta-startu");
    expect(tag).toContain("min-h-11");
  });
});
