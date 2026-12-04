import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);

describe("/narzedzia/planer-wydarzenia (#753)", () => {
  it("ma tytuł, opis do 160 znaków i canonical na siebie", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(70);
    expect(String(metadata.description).length).toBeGreaterThan(80);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/narzedzia\/planer-wydarzenia$/);
  });

  it("ma jeden h1, FAQ i dane strukturalne oraz link do poradnika o sztafecie", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("FAQPage");
    expect(html).toContain("WebApplication");
    expect(html).toContain('href="/poradniki/sztafeta-jak-zorganizowac"');
  });

  it("jest w sitemapie i linkowana z /dla-klubow oraz z poradnika o sztafecie", async () => {
    expect(sitemap().some((e) => e.url.endsWith("/narzedzia/planer-wydarzenia"))).toBe(true);
    const { default: Clubs } = await import("../../dla-klubow/page");
    expect(renderToStaticMarkup(<Clubs />)).toContain('href="/narzedzia/planer-wydarzenia"');
    const { default: Guide } = await import("../../poradniki/sztafeta-jak-zorganizowac/page");
    expect(renderToStaticMarkup(<Guide />)).toContain('href="/narzedzia/planer-wydarzenia"');
  });
});
