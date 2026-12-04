import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GLOSSARY, GLOSSARY_RELATED, glossaryRelated, glossarySlug } from "@wydolni/core/glossary";
import { t } from "@wydolni/ui-tokens/i18n";
import sitemap from "@/app/sitemap";
import IndexPage from "../page";
import Page, { generateMetadata, generateStaticParams } from "./page";

const render = async (slug: string) => renderToStaticMarkup(await Page({ params: Promise.resolve({ slug }) } as never));
const SUFFIX = " · Wydolni";

describe("/slownik/[slug]", () => {
  it("terms have unique slugs; the build prerenders a subset of them (the rest render on first visit)", () => {
    const all = GLOSSARY.map((g) => glossarySlug(g.term));
    expect(new Set(all).size).toBe(GLOSSARY.length);
    const params = generateStaticParams();
    expect(params.length).toBeGreaterThan(0);
    expect(params.every((p) => all.includes(p.slug))).toBe(true);
  });

  it("every term has a title that fits with the site suffix, a 50-160 char description and a self canonical", async () => {
    for (const g of GLOSSARY) {
      const slug = glossarySlug(g.term);
      const m = await generateMetadata({ params: Promise.resolve({ slug }) } as never);
      expect(String(m.title).length + SUFFIX.length, g.term).toBeLessThanOrEqual(60);
      expect(String(m.description).length, g.term).toBeGreaterThanOrEqual(50);
      expect(String(m.description).length, g.term).toBeLessThanOrEqual(160);
      expect(String(m.alternates?.canonical)).toMatch(new RegExp(`/slownik/${slug}$`));
    }
  });

  it("an unknown slug is noindex in metadata and 404 on render", async () => {
    const m = await generateMetadata({ params: Promise.resolve({ slug: "nie-ma" }) } as never);
    expect(m.robots).toMatchObject({ index: false });
    await expect(render("nie-ma")).rejects.toThrow();
  });

  it("renders the definition, the tool link, DefinedTerm + BreadcrumbList JSON-LD and the free-note", async () => {
    const g = GLOSSARY.find((x) => x.term === "Drop buta")!;
    const html = await render(glossarySlug(g.term));
    expect(html).toContain(g.definition);
    expect(html).toContain(`href="${g.href}"`);
    expect(html).toContain("DefinedTerm");
    expect(html).toContain("BreadcrumbList");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('href="/slownik"');
  });

  it("shows the visible breadcrumb trail next to the structured one", async () => {
    const html = await render(glossarySlug(GLOSSARY[0].term));
    expect(html).toContain(`aria-label="${t("calc.common.crumbsLabel")}"`);
    expect(html).toContain('aria-current="page"');
  });

  it("all pages are in the sitemap and linked from the index", () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    const index = renderToStaticMarkup(<IndexPage />);
    for (const g of GLOSSARY) {
      const path = `/slownik/${glossarySlug(g.term)}`;
      expect(urls, path).toContain(path);
      expect(index, path).toContain(`href="${path}"`);
    }
  });

  it("every 'read more' link points to a page that exists (is in the sitemap) and is rendered on the term page", async () => {
    const urls = new Set(sitemap().map((e) => new URL(e.url).pathname));
    for (const term of Object.keys(GLOSSARY_RELATED)) {
      const entry = GLOSSARY.find((g) => g.term === term)!;
      const html = await render(glossarySlug(term));
      expect(html, term).toContain("Gdzie przeczytać więcej");
      for (const r of glossaryRelated(entry)) {
        expect(urls.has(r.href), `${term} -> ${r.href}`).toBe(true);
        expect(html, r.href).toContain(`href="${r.href}"`);
      }
    }
  });

  it("a term without related links has no 'read more' block", async () => {
    expect(await render(glossarySlug("Mila"))).not.toContain("Gdzie przeczytać więcej");
  });

  it("ends the definition with one 'next step' card that links to the tool", async () => {
    const g = GLOSSARY.find((x) => x.term === "Drop buta")!;
    const html = await render(glossarySlug(g.term));
    expect(html).toContain("Następny krok");
    expect(html.match(new RegExp(`href="${g.href}"`, "g"))).toHaveLength(1);
  });
});
