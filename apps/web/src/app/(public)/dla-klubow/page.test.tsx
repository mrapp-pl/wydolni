import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import Page, { metadata } from "./page";

const html = renderToStaticMarkup(<Page />);
const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");

describe("/dla-klubow", () => {
  it("ma tytuł, opis do 160 znaków i canonical na siebie", () => {
    expect(String(metadata.title)).toContain("klubów");
    const d = String(metadata.description);
    expect(d.length).toBeGreaterThan(80);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/dla-klubow$/);
  });

  it("ma jeden h1, FAQ (JSON-LD) i sekcję „Czego nie robimy”", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("FAQPage");
    expect(text).toContain("Czego nie robimy");
    expect(text).toContain("Nic i nigdy");
    expect(text).toContain("Nie, chyba że wyraźnie napiszemy inaczej");
  });

  it("linkuje tylko do istniejących stron, bez formularza i żywej ramki", () => {
    const hrefs = [...html.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThanOrEqual(5);
    expect(html).not.toMatch(/<form|<iframe|<input|href="[^"]*embed\//);
  });

  it("documents the embed parameters as escaped text", () => {
    expect(text).toContain("distance=hm&amp;theme=dark");
    expect(text).toContain("wydolni:height");
  });

  it("pokazuje kod do osadzenia obu widżetów jako tekst (nie jako ramkę)", () => {
    expect(text).toContain("/embed/kalkulator-tempa");
    expect(text).toContain("/embed/prognoza-wyniku");
    expect(html).toContain("&lt;iframe");
  });

  it("jest w sitemap", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/dla-klubow"))).toBe(true);
  });
});
