import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parsePost, type PostFrontmatter } from "@wydolni/agents/content";
import { contentPaths } from "@wydolni/agents/repo";
import { DANGEROUS_HREFS, LIVE_EVENT_ATTR } from "@/lib/xss-payloads";
import { ArticleJsonLd } from "./ArticleJsonLd";
import { PostBody } from "./PostBody";
import { PostFooter } from "./PostFooter";

const evil = '</script><script>alert(1)</script><img src=x onerror=alert(1)>"';

const frontmatter = {
  title: `Tytuł ${evil}`,
  slug: "xss",
  summary: `Opis ${evil}`,
  date: "2026-11-01",
  reviewed_at: "2026-11-02",
  reviewed_by: `Redaktor ${evil}`,
  author: `Autor ${evil}`,
  ai_assisted: true,
  sources: [{ name: `Źródło ${evil}`, url: "https://example.org/a?x=1&y=<2>", accessed: "2026-11-01" }],
} as unknown as PostFrontmatter;

describe("PostBody", () => {
  it("surowy HTML z treści wpisu nie staje się znacznikiem ani linkiem", () => {
    const html = renderToStaticMarkup(
      <PostBody body={"<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[a](javascript:alert(1))"} />,
    );
    expect(html).not.toMatch(/<(script|img)\b/i);
    expect(html).not.toMatch(LIVE_EVENT_ATTR);
    expect(html).not.toMatch(/<a\b/i);
  });
});

describe("ArticleJsonLd", () => {
  it("dane z frontmatter nie zamykają <script> (jeden znacznik, brak surowego `<` w treści)", () => {
    const html = renderToStaticMarkup(<ArticleJsonLd frontmatter={frontmatter} url="https://example.org/blog/xss" siteUrl="https://example.org" />);
    const inner = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    expect(inner).not.toContain("<");
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    const graph = JSON.parse(inner) as { "@graph": { headline?: string }[] };
    expect(graph["@graph"][0]?.headline).toBe(frontmatter.title);
  });
});

describe("PostFooter", () => {
  const html = renderToStaticMarkup(<PostFooter frontmatter={frontmatter} />);

  it("pola frontmatter są escapowane przez React (brak żywych znaczników i atrybutów)", () => {
    expect(html).not.toMatch(/<(script|img)\b/i);
    expect(html).not.toMatch(LIVE_EVENT_ATTR);
    expect(html).toContain("&lt;script&gt;");
  });

  it("adres źródła trafia do href z escapowaniem znaków specjalnych", () => {
    expect(html).toContain('href="https://example.org/a?x=1&amp;y=&lt;2&gt;"');
  });
});

describe("schemat frontmatter: adres źródła (trafia do <a href> w stopce)", () => {
  const post = (url: string) =>
    `---\ntitle: "Tytuł wpisu testowego"\nslug: xss\ndate: 2026-11-01\nauthor: Wydolni\nsummary: "${"Streszczenie wpisu testowego. ".repeat(2)}"\nsources:\n  - name: Źródło\n    url: "${url}"\n    accessed: 2026-11-01\nai_assisted: false\nstatus: published\n---\n\nTreść.\n`;

  it("akceptuje https", () => {
    expect(parsePost(post("https://example.org/a")).ok).toBe(true);
  });

  it.each(
    DANGEROUS_HREFS.filter((h) => !h.includes("\n") && !h.includes("\t")).map((h) => [h] as const),
  )("odrzuca adres źródła %j", (url) => {
    expect(parsePost(post(url)).ok).toBe(false);
  });
});

describe("opublikowane wpisy (content/blog)", () => {
  const dir = contentPaths().blog;
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")) : [];

  it("każdy wpis renderuje się bez żywego HTML-a i bez adresów javascript:", () => {
    for (const file of files) {
      const parsed = parsePost(readFileSync(join(dir, file), "utf8"));
      expect(parsed.ok, file).toBe(true);
      if (!parsed.ok) continue;
      const html = renderToStaticMarkup(<PostBody body={parsed.post.body} />);
      expect(html, file).not.toMatch(/<(script|img|iframe|svg)\b/i);
      expect(html, file).not.toMatch(LIVE_EVENT_ATTR);
      expect(html, file).not.toMatch(/href="\s*(javascript|data|vbscript):/i);
    }
  });
});
