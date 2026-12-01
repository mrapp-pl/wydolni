import { beforeEach, describe, expect, it, vi } from "vitest";

// Pusty blog: poza sitemap i noindex; z pierwszym wpisem wraca samo (#475).
const posts = vi.hoisted(() => ({ list: [] as unknown[] }));

vi.mock("@/lib/blog", async (orig) => ({
  ...(await orig<typeof import("@/lib/blog")>()),
  getPublishedPosts: () => posts.list,
}));

const POST = { frontmatter: { slug: "pierwszy", date: "2026-12-01", reviewed_at: "2026-12-02" } };

describe("blog a wyszukiwarka", () => {
  beforeEach(() => {
    posts.list = [];
  });

  it("pusty blog: /blog nie ma w sitemap i ma noindex, follow", async () => {
    const { default: sitemap } = await import("./sitemap");
    const { generateMetadata } = await import("./(public)/blog/page");
    expect(sitemap().some((e) => new URL(e.url).pathname === "/blog")).toBe(false);
    expect(generateMetadata().robots).toEqual({ index: false, follow: true });
  });

  it("jeden wpis: /blog jest w sitemap i bez noindex", async () => {
    posts.list = [POST];
    const { default: sitemap } = await import("./sitemap");
    const { generateMetadata } = await import("./(public)/blog/page");
    const paths = sitemap().map((e) => new URL(e.url).pathname);
    expect(paths).toContain("/blog");
    expect(paths).toContain("/blog/pierwszy");
    expect(generateMetadata().robots).toBeUndefined();
  });
});
