import type { Metadata } from "next";
import Link from "next/link";
import { roadmapColumns, roadmapIssueUrl } from "@wydolni/core/roadmap";
import { ROADMAP } from "@wydolni/core/roadmap.data";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/roadmapa";
const TITLE = t("roadmap.title");
const DESCRIPTION = t("roadmap.lead");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function RoadmapPage() {
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("roadmap.name"), path: PATH },
  ];
  const columns = roadmapColumns(ROADMAP);
  const graph = [
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("roadmap.name")} lead={t("roadmap.lead")} />
      {ROADMAP.length === 0 ? (
        <EmptyState icon="blog" text={t("roadmap.empty")} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {columns.map((col) => (
            <section key={col.status} aria-labelledby={`roadmap-${col.status}`} className="flex flex-col gap-3">
              <h2 id={`roadmap-${col.status}`} className="text-lg font-semibold text-ink">
                {t(`roadmap.columns.${col.status}`)}
              </h2>
              {col.items.length === 0 ? (
                <p className="text-sm text-muted">{t("roadmap.columnEmpty")}</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {col.items.map((item) => (
                    <li key={item.id} id={`roadmap-item-${item.id}`} className="scroll-mt-20">
                      <Card as="div">
                        <h3 className="text-md font-semibold text-ink">{item.title}</h3>
                        <p className="mt-1 text-sm text-muted">{item.summary}</p>
                        {roadmapIssueUrl(item) ? (
                          <a
                            href={roadmapIssueUrl(item) ?? undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t("roadmap.voteLabel", { title: item.title })}
                            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline"
                          >
                            {t("roadmap.vote")}
                          </a>
                        ) : null}
                      </Card>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}
      <p className="max-w-prose text-sm text-muted">{t("roadmap.voteHint")}</p>
      <p className="max-w-prose text-sm text-muted">
        {t("roadmap.how")}{" "}
        <Link href="/zmiany" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("roadmap.changesLink")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
