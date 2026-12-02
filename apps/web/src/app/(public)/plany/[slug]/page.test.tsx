import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import PlanPage, { generateStaticParams } from "./page";

describe("/plany/[slug] — see also block", () => {
  const urls = sitemap().map((e) => new URL(e.url).pathname);

  it.each(generateStaticParams().map((p) => [p.slug] as const))("%s: shows goal pages and the pace table, all in the sitemap", async (slug) => {
    const html = renderToStaticMarkup(await PlanPage({ params: Promise.resolve({ slug }) }));
    const block = html.match(/<section aria-labelledby="plan-see-also"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(block).toContain("print:hidden");
    expect(block).toMatch(/<h2 id="plan-see-also"/);
    const links = [...block.matchAll(/href="([^"]+)"/g)].map((m) => m[1] as string);
    expect(links.filter((l) => l.startsWith("/tempo/")).length).toBeGreaterThanOrEqual(1);
    expect(links.filter((l) => l.startsWith("/tempo/")).length).toBeLessThanOrEqual(6);
    expect(links).toContain(`/tabela-tempa/${slug}`);
    for (const href of links) expect(urls, href).toContain(href);
    expect(block).not.toMatch(/\{\w+\}|undefined|NaN/);
  });
});
