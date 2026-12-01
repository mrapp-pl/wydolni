import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CityPage, { generateStaticParams as cityParams } from "./bieganie/[miasto]/page";
import PlanPage, { generateStaticParams as planParams } from "./plany/[slug]/page";
import CatalogPage, { generateStaticParams as catalogParams } from "./katalog/[kod]/page";

// #1356: samodzielne linki na listach mają mieć obszar dotyku min. 44 px (standard projektu, WCAG 2.2 AA ≥ 24 px).
const smallLinks = (html: string) =>
  (html.match(/<li[^>]*>\s*<a [^>]*>/g) ?? []).filter((tag) => /text-accent|underline/.test(tag) && !tag.includes("min-h-11"));

describe("listy linków na stronach publicznych", () => {
  it("/bieganie/[miasto]: linki list mają min-h-11", async () => {
    const [first] = cityParams();
    const html = renderToStaticMarkup(await CityPage({ params: Promise.resolve(first) }));
    expect(smallLinks(html)).toEqual([]);
  });

  it("/plany/[slug]: linki list mają min-h-11", async () => {
    const [first] = planParams();
    const html = renderToStaticMarkup(await PlanPage({ params: Promise.resolve(first) }));
    expect(smallLinks(html)).toEqual([]);
  });

  it("/katalog/[kod]: linki list mają min-h-11", async () => {
    const [first] = await Promise.resolve(catalogParams());
    const html = renderToStaticMarkup(await CatalogPage({ params: Promise.resolve(first) } as never));
    expect(smallLinks(html)).toEqual([]);
  });
});
