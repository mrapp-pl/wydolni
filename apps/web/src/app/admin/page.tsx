import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatPolishDate } from "@wydolni/agents/date";
import { listDrafts, listPublished } from "@wydolni/agents/repo";
import { t } from "@wydolni/ui-tokens/i18n";
import { StatusPill, checkSummary } from "@/components/admin/CheckReport";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { isAdminEnabled, runCheck } from "@/lib/admin";
import { Loading } from "@/components/plan/ui";

async function Queue({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await connection(); // pliki czytane przy każdym żądaniu, nigdy w buildzie
  const justPublished = (await searchParams).opublikowano;
  const drafts = listDrafts();
  const published = listPublished();
  const publishedPost = typeof justPublished === "string" ? published.find((p) => p.frontmatter.slug === justPublished) : undefined;
  return (
    <>
      {publishedPost ? (
        <p role="status" className="rounded-control bg-ok-soft p-3 text-sm text-ink">
          {t("blog.admin.publish.done", { title: publishedPost.frontmatter.title })}{" "}
          <Link href={`/blog/${publishedPost.frontmatter.slug}`} className="text-accent underline underline-offset-2">
            {t("blog.admin.publish.view")}
          </Link>
        </p>
      ) : null}
      <section aria-labelledby="kolejka" className="flex flex-col gap-3">
        <h2 id="kolejka" className="text-lg font-semibold text-ink">
          {t("blog.admin.queue")}
        </h2>
        {drafts.length === 0 ? (
          <Card>
            <EmptyState icon="blog" text={t("blog.admin.queueEmpty")} />
          </Card>
        ) : (
          <Card className="p-0 sm:p-0">
            <ul className="divide-y divide-line">
              {drafts.map((draft) => {
                const summary = checkSummary(runCheck(draft.text));
                const fm = draft.parsed.ok ? draft.parsed.post.frontmatter : null;
                return (
                  <li key={draft.slug}>
                    <Link href={`/admin/${draft.slug}`} className="group flex items-start gap-4 p-4 hover:bg-zebra sm:p-5">
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <span className="text-md font-semibold text-ink group-hover:text-accent">{fm?.title ?? draft.slug}</span>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                          <StatusPill status={fm ? (fm.status === "rejected" ? "warn" : "ok") : "error"}>
                            {t(`blog.admin.status.${fm ? fm.status : "invalid"}`)}
                          </StatusPill>
                          <StatusPill status={summary.status}>{summary.text}</StatusPill>
                          {fm ? <span>{formatPolishDate(fm.date)}</span> : null}
                        </div>
                        {fm?.rejection_note ? (
                          <p className="text-sm text-muted">
                            {t("blog.admin.rejectionNote", { date: fm.rejected_at ? formatPolishDate(fm.rejected_at) : "", note: fm.rejection_note })}
                          </p>
                        ) : null}
                      </div>
                      <Icon name="chevronRight" size={20} className="mt-1 shrink-0 text-muted" />
                      <span className="sr-only">{t("blog.admin.open")}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>

      <section aria-labelledby="opublikowane" className="flex flex-col gap-3">
        <h2 id="opublikowane" className="text-lg font-semibold text-ink">
          {t("blog.admin.published")}
        </h2>
        {published.length === 0 ? (
          <p className="text-md text-muted">{t("blog.admin.publishedEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-md">
            {published.map(({ frontmatter: fm }) => (
              <li key={fm.slug}>
                <Link href={`/blog/${fm.slug}`} className="text-accent underline underline-offset-2">
                  {fm.title}
                </Link>{" "}
                <span className="text-sm text-muted">· {fm.reviewed_by}, {formatPolishDate(fm.reviewed_at ?? fm.date)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  if (!isAdminEnabled()) notFound();
  return (
    <>
      <PageHeader title={t("blog.admin.title")} lead={t("blog.admin.lead")} />
      <Suspense fallback={<Loading text={t("common.loading")} />}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </>
  );
}
