import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { blogListJsonLdGraph } from "@/components/blog/blogListJsonLd";
import { PostList } from "@/components/blog/PostList";
import { RssLink } from "@/components/blog/RssLink";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { getPublishedPosts, siteUrl } from "@/lib/blog";

// Pusty blog (sam EmptyState) = cienka strona: poza wyszukiwarką, dopóki nie ma pierwszego wpisu.
export function generateMetadata(): Metadata {
  return {
    title: t("site.sections.blog.metaTitle"),
    description: t("site.sections.blog.metaDescription"),
    alternates: {
      canonical: `${siteUrl()}/blog`,
      types: { "application/rss+xml": [{ url: `${siteUrl()}/blog/rss.xml`, title: t("blog.rss.title") }] },
    },
    openGraph: {
      title: t("site.sections.blog.metaTitle"),
      description: t("site.sections.blog.metaDescription"),
      url: `${siteUrl()}/blog`,
      locale: "pl_PL",
      type: "website",
      images: [OG_IMAGE],
    },
    robots: getPublishedPosts().length === 0 ? { index: false, follow: true } : undefined,
  };
}

// SSG: lista czytana z content/blog przy budowie (synchronicznie — bez danych z żądania).
export default function BlogPage() {
  const posts = getPublishedPosts();
  const graph = blogListJsonLdGraph(posts);
  return (
    <>
      <PageHeader title={t("site.sections.blog.title")} lead={t("site.sections.blog.lead")} />
      {posts.length > 0 ? (
        <PostList posts={posts} />
      ) : (
        <Card>
          <EmptyState icon="blog" text={t("site.sections.blog.empty")} />
        </Card>
      )}
      <RssLink />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
