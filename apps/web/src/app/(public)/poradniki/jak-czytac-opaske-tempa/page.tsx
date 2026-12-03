import type { Metadata } from "next";
import { BAD_DAY_FROM_KM, BAD_DAY_SLOWDOWN, CAUTIOUS_SLOWDOWN, paceBandScenarios, raceDistanceKm } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { PaceBandTable } from "@/components/calc/PaceBandTable";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";

const PATH = "/poradniki/jak-czytac-opaske-tempa";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

/** Examples: half marathon in 1:45:00 and marathon in 4:00:00 (pages /tempo/polmaraton-1-45 and /tempo/maraton-4-00). */
export const EXAMPLES = [
  { key: "distanceHalf", distanceKm: raceDistanceKm("hm"), goalSeconds: 105 * 60 },
  { key: "distanceMarathon", distanceKm: raceDistanceKm("marathon"), goalSeconds: 240 * 60 },
] as const;

export const metadata: Metadata = {
  title: tc("guides.paceBandGuide.title"),
  description: tc("guides.paceBandGuide.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.paceBandGuide.title"),
    description: tc("guides.paceBandGuide.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.paceBandGuide.title"),
    description: tc("guides.paceBandGuide.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.paceBandGuide.faq.q${n}`),
  a: tc(`guides.paceBandGuide.faq.a${n}`),
}));

const TOOLS = [
  ["/narzedzia/tabliczka-tempa", "toolBand"],
  ["/narzedzia/negative-split", "toolNegative"],
  ["/poradniki/jak-rozlozyc-tempo-na-dystansie", "toolPacing"],
  ["/poradniki/zajac-na-zawodach", "toolPacers"],
  ["/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", "toolWatch"],
  ["/slownik/opaska-tempa", "toolGlossary"],
] as const;

export default function PaceBandGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.paceBandGuide.title"),
      description: tc("guides.paceBandGuide.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.paceBandGuide.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        title={tc("guides.paceBandGuide.name")}
        path={PATH}
        lead={tc("guides.paceBandGuide.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.paceBandGuide.disclaimer")}
        related={relatedForGuide("jak-czytac-opaske-tempa")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.paceBandGuide.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.paceBandGuide.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.paceBandGuide.whatBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.columnsTitle")}</h2>
        <p className="text-md text-ink">
          {tc("guides.paceBandGuide.columnsBody", {
            cautious: Math.round(CAUTIOUS_SLOWDOWN * 100),
            bad: Math.round(BAD_DAY_SLOWDOWN * 100),
            badKm: BAD_DAY_FROM_KM,
          })}
        </p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.examplesTitle")}</h2>
      {EXAMPLES.map((ex) => {
        const caption = tc("guides.paceBandGuide.tableCaption", {
          distance: tc(`guides.paceBandGuide.${ex.key}`, { time: formatDuration(ex.goalSeconds) }),
        });
        return (
          <Card key={ex.key}>
            <h3 className="pb-2 text-sm font-semibold text-ink">{caption}</h3>
            <PaceBandTable scenarios={paceBandScenarios({ distanceKm: ex.distanceKm, goalSeconds: ex.goalSeconds })} />
          </Card>
        );
      })}
      <p className="max-w-prose text-sm text-muted">{tc("guides.paceBandGuide.tableNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.evenTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.paceBandGuide.evenBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.crowdTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["c1", "c2", "c3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.paceBandGuide.crowd.${k}`)}</li>
          ))}
        </ul>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
