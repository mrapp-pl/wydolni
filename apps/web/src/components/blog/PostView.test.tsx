import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Post } from "@wydolni/agents/content";
import { PostView } from "./PostView";

const post = {
  frontmatter: {
    title: "Test post",
    slug: "test-post",
    summary: "Short summary.",
    date: "2026-11-01",
    author: "Redakcja",
    status: "published",
    sources: [],
    calculators: [],
  },
  body: "## A\n\nx\n\n## B\n\ny\n\n## C\n\nz\n",
} as unknown as Post;

describe("PostView", () => {
  it("shows one H1, the in-short box before the body and a body anchor for the outline", () => {
    const html = renderToStaticMarkup(<PostView post={post} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.indexOf("W skrócie")).toBeGreaterThan(-1);
    expect(html.indexOf("W skrócie")).toBeLessThan(html.indexOf('id="article-body"'));
    expect(html).toContain("Short summary.");
  });
  it("uses h2 for the title in the editor preview", () => {
    const html = renderToStaticMarkup(<PostView post={post} headingLevel={2} />);
    expect(html).not.toContain("<h1");
  });
});
