import { t } from "@wydolni/ui-tokens/i18n";
import { getPublishedPosts, rssDate, siteUrl } from "@/lib/blog";

const xml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Kanał RSS 2.0 z opublikowanych wpisów (prerenderowany przy budowie — bez danych z żądania).
export function GET() {
  const base = siteUrl();
  const posts = getPublishedPosts().slice(0, 30);
  const items = posts
    .map(({ frontmatter: fm }) => {
      const link = `${base}/blog/${fm.slug}`;
      return [
        "    <item>",
        `      <title>${xml(fm.title)}</title>`,
        `      <link>${link}</link>`,
        `      <guid isPermaLink="true">${link}</guid>`,
        `      <pubDate>${rssDate(fm.date)}</pubDate>`,
        `      <description>${xml(fm.summary)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(t("blog.rss.title"))}</title>
    <link>${base}/blog</link>
    <description>${xml(t("blog.rss.description"))}</description>
    <language>pl-PL</language>
    <atom:link href="${base}/blog/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
  return new Response(body, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
