import Link from "next/link";
import { formatPolishDate } from "@wydolni/agents/date";
import type { Post } from "@wydolni/agents/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";

/** Lista wpisów: jedna karta, pozycje oddzielone linią (bez kart w kartach). */
export function PostList({ posts }: { posts: Post[] }) {
  return (
    <Card className="p-0 sm:p-0">
      <ul className="divide-y divide-line">
        {posts.map(({ frontmatter }) => (
          <li key={frontmatter.slug}>
            <Link
              href={`/blog/${frontmatter.slug}`}
              className="group flex items-start gap-4 p-4 hover:bg-zebra sm:p-5"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 className="text-lg font-semibold text-ink group-hover:text-accent">{frontmatter.title}</h2>
                <p className="text-sm text-muted">
                  <time dateTime={frontmatter.date}>
                    {t("blog.list.published", { date: formatPolishDate(frontmatter.date) })}
                  </time>
                </p>
                <p className="text-md text-muted">{frontmatter.summary}</p>
              </div>
              <Icon name="chevronRight" size={20} className="mt-1 shrink-0 text-muted" />
              <span className="sr-only">{t("blog.list.readMore")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
