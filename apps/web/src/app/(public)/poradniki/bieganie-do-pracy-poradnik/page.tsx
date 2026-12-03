import type { Metadata } from "next";
import { runCommute } from "@wydolni/core/run-commute";
import { formatDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/bieganie-do-pracy-poradnik";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["route", "time", "bag", "trial"] as const;

export const metadata: Metadata = {
  title: tc("guides.runCommute.title"),
  description: tc("guides.runCommute.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runCommute.title"),
    description: tc("guides.runCommute.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runCommute.title"),
    description: tc("guides.runCommute.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runCommute.faq.q${n}`),
  a: tc(`guides.runCommute.faq.a${n}`),
}));

/** Przykład liczony przez rdzeń: 5 km w jedną stronę, tempo 6:00/km, 2 dni w tygodniu, 46 tygodni w roku. */
export const EXAMPLE = { oneWayKm: 5, paceSPerKm: 360, daysPerWeek: 2, weeksPerYear: 46 } as const;

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("runCommute"), "toolCalc"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/tabela-tempa/ile-krokow", "toolSteps"],
  [calcPath("pace"), "toolPace"],
  ["/slownik", "toolGlossary"],
];

export default function RunCommuteGuidePage() {
  const ex = runCommute(EXAMPLE)!;
  const graph = [
    articleJsonLd({
      headline: tc("guides.runCommute.title"),
      description: tc("guides.runCommute.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.runCommute.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.runCommute.name")}
        path={PATH}
        lead={tc("guides.runCommute.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.runCommute.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.runCommute.${key}` as ContentKey) }))}
        related={relatedForGuide("bieganie-do-pracy-poradnik")}
        faq={{ title: tc("guides.runCommute.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.runCommute.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.runCommute.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runCommute.exampleTitle")}</h2>
        <p className="max-w-prose text-md text-ink">
          {tc("guides.runCommute.exampleBody", {
            km: formatDecimal(EXAMPLE.oneWayKm, 0),
            pace: formatPace(EXAMPLE.paceSPerKm),
            oneWay: formatDuration(ex.oneWaySeconds),
            daily: formatDuration(ex.dailySeconds),
            days: String(EXAMPLE.daysPerWeek),
            weeklyKm: formatDecimal(ex.weeklyKm, 0),
            yearlyKm: formatDecimal(ex.yearlyKm, 0),
          })}
        </p>
      </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
