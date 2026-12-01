import type { Metadata } from "next";
import { pageMetadata } from "@/components/calc/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { ArticleJsonLd } from "@/components/blog/ArticleJsonLd";
import { PostView } from "@/components/blog/PostView";
import { Icon } from "@/components/ui/Icon";
import { getPublishedPost, getPublishedPosts, siteUrl } from "@/lib/blog";

/** Gdy nie ma jeszcze wpisów: Cache Components wymaga ≥ 1 parametru, więc prerenderujemy jeden adres-zaślepkę (404). */
const EMPTY_PLACEHOLDER = "brak-wpisow";

// Nieznany adres czeka na pełny render zamiast dostać powłokę strony, więc notFound() daje HTTP 404 (nie 200).
export const ensureStatic = "navigation";

// SSG: każdy opublikowany wpis prerenderowany przy budowie.
export function generateStaticParams() {
  const slugs = getPublishedPosts().map((post) => ({ slug: post.frontmatter.slug }));
  return slugs.length > 0 ? slugs : [{ slug: EMPTY_PLACEHOLDER }];
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = getPublishedPost(slug);
  if (!post) return { title: t("site.notFound.title"), robots: { index: false } };
  return pageMetadata({
    title: post.frontmatter.title,
    description: post.frontmatter.summary,
    path: `/blog/${slug}`,
    type: "article",
    publishedTime: post.frontmatter.date,
  });
}

async function Post({ params }: Pick<PageProps<"/blog/[slug]">, "params">) {
  const { slug } = await params;
  const post = getPublishedPost(slug);
  if (!post) notFound();
  const url = `${siteUrl()}/blog/${slug}`;
  return (
    <>
      <ArticleJsonLd frontmatter={post.frontmatter} url={url} siteUrl={siteUrl()} />
      <PostView post={post} />
    </>
  );
}

// Parametr czytany w <Suspense> (Cache Components): znane wpisy są w pełni prerenderowane przy budowie.
// Nieznany adres: dzięki `ensureStatic = "navigation"` odpowiedź czeka na cały render → 404 z `noindex`.
export default function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  return (
    <>
      <Link href="/blog" className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 self-start text-sm font-medium text-muted hover:text-ink">
        <Icon name="arrowLeft" size={18} />
        {t("blog.post.back")}
      </Link>
      <Suspense fallback={null}>
        <Post params={params} />
      </Suspense>
    </>
  );
}
