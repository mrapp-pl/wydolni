import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatPolishDate } from "@wydolni/agents/date";
import { readDraft } from "@wydolni/agents/repo";
import { t } from "@wydolni/ui-tokens/i18n";
import { CheckReport, StatusPill } from "@/components/admin/CheckReport";
import { DraftEditor, PublishForm, RejectForm } from "@/components/admin/DraftForms";
import { PostView } from "@/components/blog/PostView";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { isAdminEnabled, runCheck } from "@/lib/admin";
import { Loading } from "@/components/plan/ui";
import { H1_CLASS } from "@/components/ui/layout";

async function Draft({ params }: Pick<PageProps<"/admin/[slug]">, "params">) {
  await connection();
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const draft = readDraft(slug);
  if (!draft) notFound();
  const report = runCheck(draft.text);
  const fm = draft.parsed.ok ? draft.parsed.post.frontmatter : null;

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className={H1_CLASS}>{fm?.title ?? slug}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusPill status={fm ? (fm.status === "rejected" ? "warn" : "ok") : "error"}>
            {t(`blog.admin.status.${fm ? fm.status : "invalid"}`)}
          </StatusPill>
          <span className="[overflow-wrap:anywhere]">{t("blog.admin.file", { file: `content/drafts/${slug}.md` })}</span>
        </div>
        {fm?.rejection_note ? (
          <p className="rounded-control bg-warn-soft p-3 text-sm text-ink">
            {t("blog.admin.rejectionNote", { date: fm.rejected_at ? formatPolishDate(fm.rejected_at) : "", note: fm.rejection_note })}
          </p>
        ) : null}
      </header>

      <div className="grid gap-4 wide:grid-cols-[minmax(0,1fr)_340px] wide:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <Card aria-labelledby="podglad">
            <h2 id="podglad" className="mb-4 text-sm font-semibold tracking-wide text-muted uppercase">
              {t("blog.admin.preview")}
            </h2>
            {draft.parsed.ok ? (
              <PostView post={draft.parsed.post} headingLevel={2} />
            ) : (
              <ul className="list-disc pl-5 text-sm text-bad">
                {draft.parsed.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            )}
          </Card>
          <Card aria-labelledby="edycja">
            <h2 id="edycja" className="mb-2 text-lg font-semibold text-ink">
              {t("blog.admin.edit")}
            </h2>
            <DraftEditor slug={slug} text={draft.text} />
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card aria-labelledby="kontrola">
            <h2 id="kontrola" className="mb-1 text-lg font-semibold text-ink">
              {t("blog.admin.check")}
            </h2>
            <p className="mb-3 text-sm text-muted">{t("blog.admin.checkHint")}</p>
            <CheckReport report={report} />
          </Card>
          <Card aria-labelledby="publikacja">
            <h2 id="publikacja" className="mb-3 text-lg font-semibold text-ink">
              {t("blog.admin.publish.title")}
            </h2>
            <PublishForm slug={slug} blocked={!report.ok} />
          </Card>
          <Card aria-labelledby="odrzucenie">
            <h2 id="odrzucenie" className="mb-3 text-lg font-semibold text-ink">
              {t("blog.admin.reject.title")}
            </h2>
            <RejectForm slug={slug} />
          </Card>
        </aside>
      </div>
    </>
  );
}

export default function AdminDraftPage({ params }: PageProps<"/admin/[slug]">) {
  if (!isAdminEnabled()) notFound();
  return (
    <>
      <Link href="/admin" className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 self-start text-sm font-medium text-muted hover:text-ink">
        <Icon name="arrowLeft" size={18} />
        {t("blog.admin.back")}
      </Link>
      <Suspense fallback={<Loading text={t("common.loading")} />}>
        <Draft params={params} />
      </Suspense>
    </>
  );
}
