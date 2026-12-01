import type { PostFrontmatter } from "@wydolni/agents/content";
import { safeJsonLd } from "@wydolni/core";
import { t } from "@wydolni/ui-tokens/i18n";
import { breadcrumbJsonLd, OG_IMAGE } from "@/components/calc/seo";

/** JSON-LD Article — bez ocen, recenzji i ofert (oceny bez prawdziwych opinii = ryzyko). */
export function articleJsonLdGraph({ frontmatter, url, siteUrl }: { frontmatter: PostFrontmatter; url: string; siteUrl: string }) {
  const article = {
    "@type": "Article",
    headline: frontmatter.title,
    description: frontmatter.summary,
    datePublished: frontmatter.date,
    dateModified: frontmatter.reviewed_at ?? frontmatter.date,
    inLanguage: "pl-PL",
    image: [`${siteUrl}${OG_IMAGE.url}`],
    url,
    mainEntityOfPage: url,
    isAccessibleForFree: true,
    author: { "@type": "Organization", name: frontmatter.author },
    ...(frontmatter.reviewed_by ? { editor: { "@type": "Person", name: frontmatter.reviewed_by } } : {}),
    publisher: { "@type": "Organization", name: t("app.name"), url: siteUrl },
    citation: frontmatter.sources.map((s) => ({ "@type": "CreativeWork", name: s.name, url: s.url })),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      article,
      breadcrumbJsonLd([
        { name: t("calc.common.home"), path: "/" },
        { name: t("site.sections.blog.title"), path: "/blog" },
        { name: frontmatter.title, path: `/blog/${frontmatter.slug}` },
      ]),
    ],
  };
}

export function ArticleJsonLd(props: { frontmatter: PostFrontmatter; url: string; siteUrl: string }) {
  const data = articleJsonLdGraph(props);
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}
