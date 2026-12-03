import { describe, expect, it } from "vitest";
import type { PostFrontmatter } from "@wydolni/agents/content";
import { publisherJsonLd } from "@/components/calc/seo";
import { articleJsonLdGraph } from "./ArticleJsonLd";

const fm = {
  title: "Jak zacząć biegać",
  slug: "jak-zaczac",
  summary: "Opis",
  date: "2026-11-01",
  reviewed_at: null,
  reviewed_by: null,
  author: "Wydolni",
  sources: [{ name: "Źródło", url: "https://example.org" }],
} as unknown as PostFrontmatter;

describe("articleJsonLdGraph", () => {
  const data = articleJsonLdGraph({ frontmatter: fm, url: "https://www.wydolni.pl/blog/jak-zaczac", siteUrl: "https://www.wydolni.pl" });
  const types = data["@graph"].map((x) => x["@type"]);

  it("zawiera Article i BreadcrumbList", () => {
    expect(types).toEqual(["Article", "BreadcrumbList"]);
  });

  it("Article ma obraz (adres bezwzględny obrazu OG) — wymóg rozszerzonego wyniku", () => {
    const article = data["@graph"][0] as { image: string[] };
    expect(article.image).toEqual(["https://www.wydolni.pl/opengraph-image"]);
  });

  it("okruszki: strona główna → blog → wpis, pozycje 1..3", () => {
    const bc = data["@graph"][1] as { itemListElement: { position: number; item: string }[] };
    expect(bc.itemListElement.map((i) => i.position)).toEqual([1, 2, 3]);
    expect(bc.itemListElement[1]?.item).toMatch(/\/blog$/);
    expect(bc.itemListElement[2]?.item).toMatch(/\/blog\/jak-zaczac$/);
  });

  it("wydawca to wspólna encja Organization (ten sam @id i logo co na reszcie serwisu)", () => {
    const article = data["@graph"][0] as { publisher: { "@id": string; logo: string } };
    expect(article.publisher).toEqual(publisherJsonLd());
    expect(article.publisher["@id"]).toMatch(/#organization$/);
    expect(article.publisher.logo).toMatch(/^https:\/\//);
  });

  it("nie dodaje ocen ani ofert", () => {
    const json = JSON.stringify(data);
    expect(json).not.toMatch(/aggregateRating|"offers"|"review"/);
  });

  it("jest serializowalny do JSON", () => {
    expect(() => JSON.parse(JSON.stringify(data))).not.toThrow();
  });
});
