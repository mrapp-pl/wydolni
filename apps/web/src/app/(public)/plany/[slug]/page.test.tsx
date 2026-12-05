import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { getPlanPage } from "@wydolni/core/plan-page";
import PlanPage, { generateStaticParams } from "./page";

describe("/plany/[slug] — see also block", () => {
  const urls = sitemap().map((e) => new URL(e.url).pathname);

  it.each(generateStaticParams().map((p) => [p.slug] as const))("%s: shows goal pages, other plans and the pace table, all in the sitemap", async (slug) => {
    const html = renderToStaticMarkup(await PlanPage({ params: Promise.resolve({ slug }) }));
    const block = html.match(/<section aria-labelledby="plan-see-also"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(block).toContain("print:hidden");
    expect(block).toMatch(/<h2 id="plan-see-also"/);
    const links = [...block.matchAll(/href="([^"]+)"/g)].map((m) => m[1] as string);
    expect(links.filter((l) => l.startsWith("/tempo/")).length).toBeGreaterThanOrEqual(1);
    expect(links.filter((l) => l.startsWith("/tempo/")).length).toBeLessThanOrEqual(6);
    expect(links).toContain(`/tabela-tempa/${getPlanPage(slug)?.variantOf ?? slug}`);
    expect(links.filter((l) => l.startsWith("/plany/")).length).toBeGreaterThanOrEqual(1);
    expect(links).not.toContain(`/plany/${slug}`);
    for (const href of links) expect(urls, href).toContain(href);
    expect(block).not.toMatch(/\{\w+\}|undefined|NaN/);
  });
});

describe("/plany/[slug] — print", () => {
  it.each(generateStaticParams().map((p) => [p.slug] as const))("%s: has a print button, a print-only URL footer, and hides the call to action in print", async (slug) => {
    const html = renderToStaticMarkup(await PlanPage({ params: Promise.resolve({ slug }) }));
    expect(html).toContain(">Drukuj plan<");
    expect(html).toContain("print:hidden");
    expect(html).toMatch(new RegExp(`<p class="hidden text-sm print:block">[^<]*wydolni\\.pl/plany/${slug}`));
    expect(html).toMatch(/<section class="[^"]*print:hidden[^"]*"><h2[^>]*>Plan pod Twoją datę/);
  });
});
