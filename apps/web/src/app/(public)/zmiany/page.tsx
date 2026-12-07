import type { Metadata } from "next";
import { ideaUrl, splitChangelog, type ChangelogEntry } from "@wydolni/core/changelog";
import { CHANGELOG } from "@wydolni/core/changelog.data";
import { t } from "@wydolni/ui-tokens/i18n";
import { siteUrl } from "@/lib/blog";
import {
  breadcrumbJsonLd,
  jsonLdHtml,
  pageMetadata,
} from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { INLINE_LINK } from "@/components/ui/card-link";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { PageHeader } from "@/components/ui/PageHeader";
import { Disclosure } from "@/components/ui/Disclosure";
import { PrintOpen } from "@/components/ui/PrintOpen";
import { formatDayLong, formatMonthYear } from "@/lib/format-day";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/zmiany";
/** Entries shown openly (each is ~900 px at 390 px, so 2 keeps the page near 2.4k px); older ones sit by month under a disclosure, all stay in the HTML. */
const LATEST_COUNT = 2;
const TITLE = t("changes.title");
const DESCRIPTION = t("changes.lead");

const base = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export const metadata: Metadata = {
  ...base,
  alternates: {
    ...base.alternates,
    types: {
      "application/rss+xml": [
        { url: `${siteUrl()}/zmiany/rss.xml`, title: t("changes.rss.title") },
      ],
    },
  },
};

function EntryCard({ e }: { e: ChangelogEntry }) {
  const idea = ideaUrl(e);
  return (
    <li id={e.id}>
      <Card as="div">
        <SectionTitle size="lg">{e.title}</SectionTitle>
        <p className="mt-0.5 text-sm text-muted">
          <time dateTime={e.date}>{formatDayLong(e.date)}</time>
          {e.fromUsers ? <> · {t("changes.fromUsers")}</> : null}
          {e.credit ? <> · {t("changes.creditBy", { name: e.credit })}</> : null}
          {idea ? (
            <>
              {" · "}
              <ExternalLink href={idea} className={INLINE_LINK}>
                {t("changes.fromIdea")}
              </ExternalLink>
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
  );
}

export default function ChangesPage() {
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("changes.name"), path: PATH },
  ];
  const { latest, older } = splitChangelog(CHANGELOG, LATEST_COUNT);
  const entries = [...latest, ...older.flatMap((g) => g.entries)];
  const graph = [
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("changes.name")} lead={t("changes.lead")} />
      {entries.length === 0 ? (
        <EmptyState icon="blog" text={t("changes.empty")} />
      ) : (
        <PrintOpen>
          <ol className="flex max-w-prose flex-col gap-3">
            {latest.map((e) => (
              <EntryCard key={e.id} e={e} />
            ))}
          </ol>
          {older.length > 0 ? (
            <div className="mt-6 flex max-w-prose flex-col gap-3">
              {older.map((g) => (
                <Disclosure key={g.month} summary={`${formatMonthYear(g.month)} (${g.entries.length})`}>
                  <ol className="flex flex-col gap-3">
                    {g.entries.map((e) => (
                      <EntryCard key={e.id} e={e} />
                    ))}
                  </ol>
                </Disclosure>
              ))}
            </div>
          ) : null}
        </PrintOpen>
      )}
      <p className="max-w-prose text-sm text-muted">{t("changes.how")}</p>
      <p className="text-sm text-muted">
        <a href="/pomoz" className={`mr-6 ${INLINE_LINK}`}>
          {t("help.footerLink")}
        </a>
        <a href="/zmiany/rss.xml" className={INLINE_LINK}>
          {t("changes.rss.link")}
        </a>
      </p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLdHtml(graph)}
      />
    </>
  );
}
