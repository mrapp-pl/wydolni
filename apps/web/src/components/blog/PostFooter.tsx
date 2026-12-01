import { formatPolishDate } from "@wydolni/agents/date";
import type { PostFrontmatter } from "@wydolni/agents/content";
import { t } from "@wydolni/ui-tokens/i18n";

/** Stopka wpisu: źródła z datą dostępu, dopisek AI, redaktor odpowiedzialny i adres do zgłoszeń. */
export function PostFooter({ frontmatter }: { frontmatter: PostFrontmatter }) {
  const email = t("blog.post.contactEmail");
  return (
    <footer className="flex flex-col gap-4 border-t border-line pt-6">
      <section aria-labelledby="zrodla" className="flex flex-col gap-2">
        <h2 id="zrodla" className="text-md font-semibold text-ink">
          {t("blog.post.sources")}
        </h2>
        <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-muted">
          {frontmatter.sources.map((source) => (
            <li key={source.url} className="[overflow-wrap:anywhere]">
              <a href={source.url} rel="noopener noreferrer" className="text-accent underline underline-offset-2">
                {source.name}
              </a>{" "}
              — {t("blog.post.accessed", { date: formatPolishDate(source.accessed) })}
            </li>
          ))}
        </ol>
      </section>
      <div className="flex flex-col gap-1 text-sm text-muted">
        {frontmatter.ai_assisted ? <p className="font-medium text-ink">{t("blog.post.aiNote")}</p> : null}
        {frontmatter.reviewed_by && frontmatter.reviewed_at ? (
          <p>
            {t("blog.post.reviewedBy", {
              name: frontmatter.reviewed_by,
              date: formatPolishDate(frontmatter.reviewed_at),
            })}
          </p>
        ) : null}
        <p>
          {t("blog.post.contact")}{" "}
          <a href={`mailto:${email}`} className="text-accent underline underline-offset-2">
            {email}
          </a>
        </p>
      </div>
    </footer>
  );
}
