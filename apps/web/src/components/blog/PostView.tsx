import { formatPolishDate } from "@wydolni/agents/date";
import type { Post } from "@wydolni/agents/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { PostBody } from "./PostBody";
import { PostFooter } from "./PostFooter";
import { RelatedCalculators } from "./RelatedCalculators";

type PostViewProps = { post: Post; /** W podglądzie panelu tytuł to h2 (h1 ma strona panelu). */ headingLevel?: 1 | 2 };

/** Pełny wpis: tytuł, data, treść, stopka ze źródłami — ten sam widok na blogu i w podglądzie redakcji. */
export function PostView({ post, headingLevel = 1 }: PostViewProps) {
  const { frontmatter, body } = post;
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <article className="flex max-w-prose flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Heading className="text-xl font-bold text-ink [overflow-wrap:anywhere]">{frontmatter.title}</Heading>
        <p className="text-sm text-muted">
          <time dateTime={frontmatter.date}>
            {t(frontmatter.status === "published" ? "blog.post.published" : "blog.post.draftDate", {
              date: formatPolishDate(frontmatter.date),
            })}
          </time>
          {" · "}
          {t("blog.post.byline", { author: frontmatter.author })}
        </p>
        <p className="rounded-card bg-accent-soft p-4 text-md text-ink">{frontmatter.summary}</p>
      </header>
      <PostBody body={body} />
      <RelatedCalculators slugs={frontmatter.calculators} />
      <PostFooter frontmatter={frontmatter} />
    </article>
  );
}
