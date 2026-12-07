import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { MIN_WEEKS_BETWEEN_A, seasonLoad, type SeasonRace, type SeasonReason } from "@wydolni/core/season";
import { TAPER_SHARES } from "@wydolni/core/taper";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/plan-sezonu-biegowego";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const metadata: Metadata = {
  title: tc("guides.seasonPlan.title"),
  description: tc("guides.seasonPlan.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.seasonPlan.title"),
    description: tc("guides.seasonPlan.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.seasonPlan.title"),
    description: tc("guides.seasonPlan.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.seasonPlan.faq.q${n}`, { minWeeks: MIN_WEEKS_BETWEEN_A }),
  a: tc(`guides.seasonPlan.faq.a${n}`, { minWeeks: MIN_WEEKS_BETWEEN_A }),
}));

const TOOLS = [
  ["/narzedzia/kalendarz-biegowy", "toolCalendar"],
  ["/narzedzia/planer-wydarzenia", "toolPlanner"],
  ["/starty", "toolRaces"],
  ["/poradniki/tapering-przed-maratonem", "toolTaper"],
  ["/poradniki/regeneracja-po-zawodach", "toolRecovery"],
  ["/poradniki/ile-tygodni-przygotowan", "toolWeeks"],
] as const;

const SECTIONS = ["main", "tuneup", "gaps", "background", "sources"] as const;

/** Worked example: one main race (A) and one tune-up race (B) six weeks earlier; dates are fixed Sundays. */
export const EXAMPLE_RACES: readonly SeasonRace[] = [
  { id: "b", date: "2027-03-14", priority: "B" },
  { id: "a", date: "2027-04-25", priority: "A" },
];

const REASON_KEYS: Record<SeasonReason, ContentKey> = {
  taperA: "guides.seasonPlan.reason.taperA",
  raceWeekA: "guides.seasonPlan.reason.raceWeekA",
  recoveryA: "guides.seasonPlan.reason.recoveryA",
  taperB: "guides.seasonPlan.reason.taperB",
  raceWeekB: "guides.seasonPlan.reason.raceWeekB",
  recoveryB: "guides.seasonPlan.reason.recoveryB",
  raceWeekC: "guides.seasonPlan.reason.raceWeekC",
};

/** YYYY-MM-DD -> DD.MM.YYYY (pure string work, no time zone involved). */
function plDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

export function exampleRows(): { weekStart: string; percent: number; reason: SeasonReason }[] {
  return seasonLoad(EXAMPLE_RACES).map((w) => ({ weekStart: w.weekStart, percent: Math.round(w.factor * 100), reason: w.reason }));
}

export default function SeasonPlanGuidePage() {
  const rows = exampleRows();
  const graph = [
    articleJsonLd({
      headline: tc("guides.seasonPlan.title"),
      description: tc("guides.seasonPlan.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.seasonPlan.name"), PATH)),
  ];
  const params = {
    minWeeks: MIN_WEEKS_BETWEEN_A,
    taper1: Math.round(TAPER_SHARES[0] * 100),
    taper2: Math.round(TAPER_SHARES[1] * 100),
    taper3: Math.round(TAPER_SHARES[2] * 100),
  };

  return (
    <>
      <ArticleLayout
        related={relatedForGuide("plan-sezonu-biegowego")}
        title={tc("guides.seasonPlan.name")}
        path={PATH}
        lead={tc("guides.seasonPlan.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.seasonPlan.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.seasonPlan.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.seasonPlan.faqTitle"), items: FAQ }}
      >
        {SECTIONS.map((s) => (
          <section key={s} className="flex max-w-prose flex-col gap-2">
            <SectionTitle size="lg">{tc(`guides.seasonPlan.${s}Title` as ContentKey)}</SectionTitle>
            <p className="text-md text-ink">{tc(`guides.seasonPlan.${s}Body` as ContentKey, params)}</p>
          </section>
        ))}
        <Card className="flex flex-col gap-2">
          <SectionTitle size="lg">{tc("guides.seasonPlan.exampleTitle")}</SectionTitle>
          <p className="max-w-prose text-md text-ink">
            {tc("guides.seasonPlan.exampleBody", { b: plDate(EXAMPLE_RACES[0]!.date), a: plDate(EXAMPLE_RACES[1]!.date) })}
          </p>
          <ul className="flex max-w-prose list-disc flex-col gap-1 pl-5 text-md text-ink">
            {rows.map((r) => (
              <li key={r.weekStart}>
                {tc("guides.seasonPlan.exampleRow", { week: plDate(r.weekStart), percent: r.percent, reason: tc(REASON_KEYS[r.reason]) })}
              </li>
            ))}
          </ul>
        </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
