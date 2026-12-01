import { describe, expect, it } from "vitest";
import type { Post } from "@wydolni/agents/content";
import { blogListJsonLdGraph } from "./blogListJsonLd";

const post = (slug: string, title: string) => ({ frontmatter: { slug, title } }) as unknown as Post;

describe("blogListJsonLdGraph", () => {
  it("pusty blog: tylko okruszki, bez CollectionPage i ItemList", () => {
    const graph = blogListJsonLdGraph([]) as Record<string, unknown>[];
    expect(graph.map((n) => n["@type"])).toEqual(["BreadcrumbList"]);
  });

  it("≥ 1 wpis: CollectionPage z ItemList i okruszki", () => {
    const graph = blogListJsonLdGraph([post("a", "Wpis A"), post("b", "Wpis B")]) as Record<string, unknown>[];
    expect(graph.map((n) => n["@type"])).toEqual(["CollectionPage", "BreadcrumbList"]);
    const list = (graph[0] as { mainEntity: { numberOfItems: number; itemListElement: { position: number; name: string; url: string }[] } }).mainEntity;
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(list.itemListElement[0]?.name).toBe("Wpis A");
    expect(list.itemListElement[1]?.url).toMatch(/^https?:\/\/.+\/blog\/b$/);
  });

  it("jest serializowalny do JSON", () => {
    expect(() => JSON.stringify(blogListJsonLdGraph([post("a", "A")]))).not.toThrow();
  });
});
