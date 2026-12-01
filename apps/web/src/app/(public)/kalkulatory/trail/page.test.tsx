import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { CALCULATORS } from "@/components/calc/registry";
import Page, { metadata, TRAIL_TOOLS } from "./page";

const html = renderToStaticMarkup(<Page />);

describe("/kalkulatory/trail", () => {
  it("ma tytuł ≤ 60 znaków, opis ≤ 160 znaków i canonical", () => {
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.alternates?.canonical)).toMatch(/\/kalkulatory\/trail$/);
  });

  it("linkuje każde narzędzie górskie pod istniejącym adresem", () => {
    for (const id of TRAIL_TOOLS) {
      const calc = CALCULATORS.find((c) => c.id === id);
      expect(calc, id).toBeDefined();
      expect(html).toContain(`href="/kalkulatory/${calc?.slug}"`);
    }
  });

  it("ma jeden h1, CollectionPage z ItemList i okruszki", () => {
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("CollectionPage");
    expect(html).toContain("ItemList");
    expect(html).toContain("BreadcrumbList");
  });

  it("linki z listy „Więcej” mają obszar dotyku min. 44 px (#1352)", () => {
    for (const href of ["/poradniki/trasa-biegu-gorskiego", "/slownik", "/kalkulatory"]) {
      const tags = html.match(new RegExp(`<a [^>]*href="${href}"[^>]*>`, "g")) ?? [];
      const tag = tags.find((t) => t.includes("text-accent")) ?? "";
      expect(tag, href).toContain("min-h-11");
    }
  });

  it("jest w sitemap", async () => {
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/kalkulatory/trail"))).toBe(true);
  });
});
