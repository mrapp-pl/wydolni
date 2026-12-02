import type { Metadata } from "next";
import Link from "next/link";
import { RUN_WALK_STAGES, stageDurationS, stageRunMin, type RunWalkStage } from "@wydolni/core/run-walk";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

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
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3, 4] as const).map((n) => ({
  q: tc(`plans.stroller.faq.q${n}`),
  a: tc(`plans.stroller.faq.a${n}`),
}));

const mainLabel = (s: RunWalkStage) =>
  s.walkMin > 0
    ? tc("plans.stroller.rowMainRunWalk", { reps: s.reps, run: s.runMin, walk: s.walkMin })
    : tc("plans.stroller.rowMainContinuous", { run: s.runMin });

export default function StrollerPlanPage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("plans.stroller.title"),
      description: tc("plans.stroller.description"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
      publisher: publisherJsonLd(),
    },
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("plans.index.home"), path: "/" },
      { name: t("plany.crumb"), path: "/plany" },
      { name: tc("plans.stroller.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("plans.stroller.name")} lead={tc("plans.stroller.lead")} />
      <FreeNote />
      <GuideNote>{tc("plans.stroller.safety")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.stroller.effortTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-md text-ink">
          <li>{tc("plans.stroller.effortBrisk")}</li>
          <li>{tc("plans.stroller.effortRun")}</li>
          <li>{tc("plans.stroller.effortWalk")}</li>
        </ul>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.stroller.howTitle")}</h2>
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
            tc("plans.stroller.minutes", { n: Math.round(stageDurationS(s) / 60) }),
          ])}
        />
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("plans.stroller.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {(
            [
              ["/narzedzia/marszobieg", "toolTimer"],
              ["/plany/od-zera-do-5-km", "toolPlan"],
            ] as const
          ).map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`plans.stroller.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.stroller.faqTitle")}</h2>
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
