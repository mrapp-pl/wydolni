import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "./sitemap";

// Every SEO page in these sections must carry a BreadcrumbList whose URLs are real sitemap pages.
// Dynamic and async routes are rendered too: params are taken from the concrete sitemap URL.
const SECTIONS = ["/poradniki", "/tabela-tempa", "/tempo", "/plany", "/slownik", "/starty", "/trasy"];
const globbed = import.meta.glob<{ default: (p?: unknown) => unknown }>("./**/page.tsx");
const allPages = Object.fromEntries(Object.entries(globbed).filter(([k]) => k.startsWith("./(public)/")));

function match(pathname: string): { file: string; params: Record<string, string> } | null {
  const want = pathname.split("/").filter(Boolean);
  // Static segments win over dynamic ones, like in the Next.js router.
  const files = Object.keys(allPages).sort((a, b) => a.split("[").length - b.split("[").length);
  for (const file of files) {
    const pattern = file.replace("./(public)/", "").replace(/\/?page\.tsx$/, "").split("/").filter((s) => s && !s.startsWith("("));
    if (pattern.length !== want.length) continue;
    const params: Record<string, string> = {};
    const ok = pattern.every((p, i) => {
      if (p.startsWith("[")) {
        params[p.replace(/[[\]]/g, "")] = want[i]!;
        return true;
      }
      return p === want[i];
    });
    if (ok) return { file, params };
  }
  return null;
}

const urls = new Set(sitemap().map((e) => e.url));
const inSection = (path: string) => SECTIONS.some((s) => path === s || path.startsWith(`${s}/`));
const paths = sitemap().map((e) => new URL(e.url).pathname).filter(inSection);

function breadcrumbs(html: string): { item: string; position: number }[][] {
  const lists: { item: string; position: number }[][] = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const json = JSON.parse(m[1]!.replace(/\\u003c/g, "<")) as Record<string, unknown>;
    const nodes = (Array.isArray(json["@graph"]) ? json["@graph"] : [json]) as Record<string, unknown>[];
    for (const n of nodes) if (n["@type"] === "BreadcrumbList") lists.push(n.itemListElement as { item: string; position: number }[]);
  }
  return lists;
}

describe("BreadcrumbList JSON-LD", () => {
  it("covers a meaningful number of pages (guards against silent drop)", () => {
    expect(paths.length).toBeGreaterThan(40);
  });

  for (const path of paths) {
    const found = match(path);
    if (!found) continue;
    it(`${path} has a breadcrumb trail pointing at sitemap URLs`, async () => {
      const mod = await allPages[found.file]!();
      const out = await mod.default({ params: Promise.resolve(found.params), searchParams: Promise.resolve({}) });
      const lists = breadcrumbs(renderToStaticMarkup(out as never));
      expect(lists.length, "no BreadcrumbList").toBe(1);
      const items = lists[0]!;
      expect(items.length).toBeGreaterThanOrEqual(2);
      items.forEach((c, i) => expect(c.position).toBe(i + 1));
      for (const c of items) expect(urls.has(c.item), `breadcrumb URL not in sitemap: ${c.item}`).toBe(true);
      expect(items.at(-1)!.item).toBe(new URL(path, items[0]!.item).toString());
    });
  }
});
