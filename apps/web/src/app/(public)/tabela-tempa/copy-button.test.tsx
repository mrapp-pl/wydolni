import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";

// Every /tabela-tempa page offers the plain-text copy button, with the table as tab-separated text.
const globbed = import.meta.glob<{ default: (p?: unknown) => unknown }>("./**/page.tsx");
const paths = sitemap().map((e) => new URL(e.url).pathname).filter((p) => p.startsWith("/tabela-tempa/"));

async function load(slug: string) {
  const hit = Object.keys(globbed).sort((a, b) => a.split("[").length - b.split("[").length).find((f) => {
    const seg = f.replace("./", "").replace("/page.tsx", "");
    return seg === slug || seg === "[dystans]";
  })!;
  const mod = await globbed[hit]!();
  const dynamic = hit.includes("[dystans]") && !hit.includes(`/${slug}/`);
  return renderToStaticMarkup((await mod.default({ params: Promise.resolve(dynamic ? { dystans: slug } : {}) })) as never);
}

describe("/tabela-tempa copy button", () => {
  it("covers all table pages", () => expect(paths.length).toBeGreaterThanOrEqual(15));
  for (const path of paths) {
    it(`${path} has a named copy button and an always-mounted status region`, async () => {
      const html = await load(path.split("/")[2]!);
      expect(html).toContain("Skopiuj tabelę");
      expect(html).toMatch(/<span role="status"[^>]*><\/span>/);
      expect(html).toContain("print:hidden");
    });
  }
});
