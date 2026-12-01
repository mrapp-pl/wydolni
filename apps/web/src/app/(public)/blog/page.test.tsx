import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata as katalog } from "../katalog/page";
import Page, { generateMetadata } from "./page";

describe("/blog", () => {
  it("ma BreadcrumbList: strona główna → blog, pozycje 1..2, adresy bezwzględne", () => {
    const html = renderToStaticMarkup(<Page />);
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "";
    const graph = JSON.parse(ld.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string; itemListElement: { position: number; item: string }[] }[];
    expect(graph[0]?.["@type"]).toBe("BreadcrumbList");
    expect(graph[0]?.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(graph[0]?.itemListElement[1]?.item).toMatch(/^https?:\/\/.+\/blog$/);
  });

  it("huby blog i katalog mają konkretne, różne tytuły (≤ 60 zn. z przyrostkiem) i opisy ≤ 160", () => {
    const blog = generateMetadata();
    const titles = [String(blog.title), String(katalog.title)];
    for (const title of titles) {
      expect(title).not.toBe("Blog");
      expect(title.length + " · Wydolni".length).toBeLessThanOrEqual(60);
    }
    expect(new Set(titles).size).toBe(2);
    expect(titles[0]!.toLowerCase()).toContain("blog biegowy");
    expect(titles[1]!.toLowerCase()).toContain("treningów biegowych");
    for (const d of [blog.description!, katalog.description!]) {
      expect(d.length).toBeGreaterThan(30);
      expect(d.length).toBeLessThanOrEqual(160);
    }
    expect(blog.description!.toLowerCase()).not.toMatch(/diagnoz|leczeni/);
  });
});
