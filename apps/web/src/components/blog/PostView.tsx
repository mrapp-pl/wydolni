import { formatPolishDate } from "@wydolni/agents/date";
import type { Post } from "@wydolni/agents/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { OutlineAside, OutlineDisclosure } from "@/components/article/Outline";
import { H1_CLASS, PAGE_STACK } from "@/components/ui/layout";
import { PostBody } from "./PostBody";
import { PostFooter } from "./PostFooter";
import { RelatedCalculators } from "./RelatedCalculators";

type PostViewProps = { post: Post; /** W podglądzie panelu tytuł to h2 (h1 ma strona panelu). */ headingLevel?: 1 | 2 };

/** Pełny wpis: tytuł, data, treść, stopka ze źródłami — ten sam widok na blogu i w podglądzie redakcji. */
export function PostView({ post, headingLevel = 1 }: PostViewProps) {
  const { frontmatter, body } = post;
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className="wide:grid wide:grid-cols-[minmax(0,1fr)_14rem] wide:items-start wide:gap-8">
      <article className={`${PAGE_STACK} min-w-0`}>
        <header className="flex max-w-prose flex-col gap-2">
          <Heading className={`${H1_CLASS} [overflow-wrap:anywhere]`}>{frontmatter.title}</Heading>
          <p className="text-sm text-muted">
            <time dateTime={frontmatter.date}>
              {t(frontmatter.status === "published" ? "blog.post.published" : "blog.post.draftDate", {
                date: formatPolishDate(frontmatter.date),
              })}
            </time>
            {" · "}
            {t("blog.post.byline", { author: frontmatter.author })}
          </p>
        </header>
        <section aria-label={t("site.article.inShort")} className="flex max-w-prose flex-col gap-1 rounded-card bg-accent-soft p-4">
          <p className="text-sm font-semibold text-accent">{t("site.article.inShort")}</p>
          <p className="text-md text-ink">{frontmatter.summary}</p>
        </section>
        <OutlineDisclosure label={t("site.article.outline")} />
        <div id="article-body" className="max-w-prose">
          <PostBody body={body} />
        </div>
        <RelatedCalculators slugs={frontmatter.calculators} />
        <PostFooter frontmatter={frontmatter} />
      </article>
      <aside className="hidden wide:block">
        <OutlineAside label={t("site.article.outline")} />
      </aside>
    </div>
  );
}
