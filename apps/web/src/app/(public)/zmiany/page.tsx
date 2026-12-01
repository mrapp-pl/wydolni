import type { Metadata } from "next";
import { ideaUrl, sortChangelog } from "@wydolni/core/changelog";
import { CHANGELOG } from "@wydolni/core/changelog.data";
import { t } from "@wydolni/ui-tokens/i18n";
import { siteUrl } from "@/lib/blog";
import { breadcrumbJsonLd, jsonLdHtml, pageMetadata } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDayLong } from "@/lib/format-day";

const PATH = "/zmiany";
const TITLE = t("changes.title");
const DESCRIPTION = t("changes.lead");

const base = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export const metadata: Metadata = {
  ...base,
  alternates: {
    ...base.alternates,
    types: { "application/rss+xml": [{ url: `${siteUrl()}/zmiany/rss.xml`, title: t("changes.rss.title") }] },
  },
};

export default function ChangesPage() {
  const entries = sortChangelog(CHANGELOG);
  const graph = [
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("changes.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={t("changes.name")} lead={t("changes.lead")} />
      {entries.length === 0 ? (
        <EmptyState icon="blog" text={t("changes.empty")} />
      ) : (
        <ol className="flex max-w-prose flex-col gap-3">
          {entries.map((e) => (
            <li key={e.id} id={e.id}>
              <Card as="div">
                <h2 className="text-lg font-semibold text-ink">{e.title}</h2>
                <p className="mt-0.5 text-sm text-muted">
                  <time dateTime={e.date}>{formatDayLong(e.date)}</time>
                  {e.fromUsers ? <> · {t("changes.fromUsers")}</> : null}
                  {e.credit ? <> · {t("changes.creditBy", { name: e.credit })}</> : null}
                {ideaUrl(e) ? (
                  <>
                    {" · "}
                    <a
                      href={ideaUrl(e) ?? undefined}
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11"
                    >
                      {t("changes.fromIdea")}
                    </a>
                  </>
                ) : null}
                </p>
                <p className="mt-2 text-md text-ink">{e.summary}</p>
                {e.points.length > 0 ? (
                  <ul className="mt-2 list-disc pl-5 text-md text-ink">
                    {e.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                ) : null}
              </Card>
            </li>
          ))}
        </ol>
      )}
      <p className="max-w-prose text-sm text-muted">{t("changes.how")}</p>
      <p className="text-sm text-muted">
        <a
          href="/pomoz"
          className="mr-6 inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11"
        >
          {t("help.footerLink")}
        </a>
        <a
          href="/zmiany/rss.xml"
          className="inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11"
        >
          {t("changes.rss.link")}
        </a>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
