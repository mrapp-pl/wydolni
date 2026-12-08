import type { Metadata } from "next";
import { BREAK_RULES } from "@wydolni/core/plan-adapt";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const HUB = { name: t("plany.crumb"), path: "/plany" } as const;
const PLAN_LINKS = [
  ["/plan-na-cel", "toolGoal"],
  ["/plany/od-zera-do-5-km", "toolRunWalk"],
  ["/kalkulatory/tempo-czas-dystans", "toolPace"],
] as const;
const PATH = "/plany/powrot-po-przerwie";

/** Daty (RRRR-MM-DD) z historii gita — do JSON-LD i OG; MODIFIED aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("plans.breakReturn.title"),
  description: tc("plans.breakReturn.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("plans.breakReturn.title"),
    description: tc("plans.breakReturn.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
};

const FAQ: FaqItem[] = ([1, 2, 3, 4, 5, 6] as const).map((n) => ({
  q: tc(`plans.breakReturn.faq.q${n}`),
  a: tc(`plans.breakReturn.faq.a${n}`),
}));

export default function BreakReturnPage() {
  const graph = [
    articleJsonLd({
      headline: tc("plans.breakReturn.title"),
      description: tc("plans.breakReturn.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("plans.breakReturn.name"), PATH, HUB)),
  ];
  return (
    <>
      <ArticleLayout
        hub={HUB}
        title={tc("plans.breakReturn.name")}
        path={PATH}
        lead={tc("plans.breakReturn.lead")}
        modified={MODIFIED}
        disclaimer={tc("plans.breakReturn.disclaimer")}
        links={PLAN_LINKS.map(([href, key]) => ({
          href,
          label: tc(`plans.breakReturn.${key}` as ContentKey),
        }))}
        faq={{ title: tc("plans.breakReturn.faqTitle"), items: FAQ }}
      >
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc("plans.breakReturn.howTitle")}</SectionTitle>
          <p className="text-md text-ink">{tc("plans.breakReturn.howBody")}</p>
        </section>
        <Card>
          <ResultTable
            caption={tc("plans.breakReturn.tableCaption")}
            columns={[
              { label: tc("plans.breakReturn.colBreak"), numeric: true },
              { label: tc("plans.breakReturn.colWindow"), numeric: true },
              { label: tc("plans.breakReturn.colCut"), numeric: true },
              { label: tc("plans.breakReturn.colNoQuality"), numeric: true },
            ]}
            rows={BREAK_RULES.map((r) => [
              tc("plans.breakReturn.rowBreak", { days: r.fromDays }),
              tc("plans.breakReturn.rowWindow", { days: r.windowDays }),
              tc("plans.breakReturn.rowCut", {
                pct: Math.round((1 - r.factor) * 100),
              }),
              r.noQualityDays > 0
                ? tc("plans.breakReturn.rowNoQuality", {
                    days: r.noQualityDays,
                  })
                : tc("plans.breakReturn.rowNoQualityNone"),
            ])}
          />
        </Card>
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc("plans.breakReturn.noteTitle")}</SectionTitle>
          <p className="text-md text-ink">{tc("plans.breakReturn.noteBody")}</p>
        </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
