import type { Metadata } from "next";
import { RUN_WALK_STAGES, stageDurationS, stageRunMin, type RunWalkStage } from "@wydolni/core/run-walk";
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
  ["/narzedzia/marszobieg", "toolTimer"],
  ["/plany/od-zera-do-5-km", "toolPlan"],
] as const;
const PATH = "/plany/marszobieg-z-wozkiem";

/** Dates (YYYY-MM-DD) for JSON-LD and OG; bump MODIFIED when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("plans.stroller.title"),
  description: tc("plans.stroller.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("plans.stroller.title"),
    description: tc("plans.stroller.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
};

const FAQ: FaqItem[] = ([1, 2, 3, 4] as const).map((n) => ({
  q: tc(`plans.stroller.faq.q${n}`),
  a: tc(`plans.stroller.faq.a${n}`),
}));

const mainLabel = (s: RunWalkStage) =>
  s.walkMin > 0
    ? tc("plans.stroller.rowMainRunWalk", {
        reps: s.reps,
        run: s.runMin,
        walk: s.walkMin,
      })
    : tc("plans.stroller.rowMainContinuous", { run: s.runMin });

export default function StrollerPlanPage() {
  const graph = [
    articleJsonLd({
      headline: tc("plans.stroller.title"),
      description: tc("plans.stroller.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("plans.stroller.name"), PATH, HUB)),
  ];

  return (
    <>
      <ArticleLayout
        hub={HUB}
        title={tc("plans.stroller.name")}
        path={PATH}
        lead={tc("plans.stroller.lead")}
        modified={MODIFIED}
        disclaimer={tc("plans.stroller.safety")}
        links={PLAN_LINKS.map(([href, key]) => ({
          href,
          label: tc(`plans.stroller.${key}` as ContentKey),
        }))}
        faq={{ title: tc("plans.stroller.faqTitle"), items: FAQ }}
      >
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc("plans.stroller.effortTitle")}</SectionTitle>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-md text-ink">
            <li>{tc("plans.stroller.effortBrisk")}</li>
            <li>{tc("plans.stroller.effortRun")}</li>
            <li>{tc("plans.stroller.effortWalk")}</li>
          </ul>
        </section>
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc("plans.stroller.howTitle")}</SectionTitle>
          <p className="text-md text-ink">{tc("plans.stroller.howBody")}</p>
        </section>
        <Card>
          <ResultTable
            caption={tc("plans.stroller.tableCaption")}
            columns={[
              { label: tc("plans.stroller.colWeek"), numeric: true },
              { label: tc("plans.stroller.colMain") },
              { label: tc("plans.stroller.colRun"), numeric: true },
              { label: tc("plans.stroller.colTotal"), numeric: true },
            ]}
            rows={RUN_WALK_STAGES.map((s) => [
              String(s.stage),
              mainLabel(s),
              tc("plans.stroller.minutes", { n: stageRunMin(s) }),
              tc("plans.stroller.minutes", {
                n: Math.round(stageDurationS(s) / 60),
              }),
            ])}
          />
        </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
