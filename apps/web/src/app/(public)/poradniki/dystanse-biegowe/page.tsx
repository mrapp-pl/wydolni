import type { Metadata } from "next";
import Link from "next/link";
import { guideDistanceRows, MARATHON_METRES, TRACK_LAP_M, type GuideDistanceId } from "@wydolni/core/distance-guide";
import { formatDecimal, formatDistance } from "@wydolni/core/calculators";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { INLINE_LINK } from "@/components/ui/card-link";
import { Card } from "@/components/ui/Card";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/dystanse-biegowe";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const SECTIONS = ["why", "track", "measure", "goals"] as const;

export const metadata: Metadata = {
  title: tc("guides.distancesGuide.title"),
  description: tc("guides.distancesGuide.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.distancesGuide.title"),
    description: tc("guides.distancesGuide.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.distancesGuide.title"),
    description: tc("guides.distancesGuide.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.distancesGuide.faq.q${n}`),
  a: tc(`guides.distancesGuide.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/kalkulatory/km-na-mile", "toolMiles"],
  ["/kalkulatory/czas-maratonu-z-tempa", "toolMarathon"],
  ["/tabela-tempa", "toolTables"],
  ["/tempo", "toolGoals"],
  ["/plany", "toolPlans"],
  ["/poradniki/bieznia-lekkoatletyczna", "toolTrack"],
  ["/poradniki/jak-rozlozyc-tempo-na-dystansie", "toolSplits"],
  ["/slownik/maraton", "toolGlossaryMarathon"],
  ["/slownik/polmaraton", "toolGlossaryHalf"],
];

const ROW_KEY: Record<GuideDistanceId, ContentKey> = {
  mile: "guides.distancesGuide.rowMile",
  "5k": "guides.distancesGuide.row5k",
  "10k": "guides.distancesGuide.row10k",
  "10mi": "guides.distancesGuide.row10mi",
  hm: "guides.distancesGuide.rowHm",
  marathon: "guides.distancesGuide.rowMarathon",
  "50k": "guides.distancesGuide.row50k",
  "100k": "guides.distancesGuide.row100k",
};

const km = (value: number) => formatDistance(value, 4);

export default function DistancesGuidePage() {
  const rows = guideDistanceRows();
  const laps = (id: GuideDistanceId) => rows.find((r) => r.id === id)!.laps;
  const params = {
    metres: new Intl.NumberFormat("pl-PL").format(MARATHON_METRES),
    halfKm: km(DISTANCE_KM.hm),
    laps5: formatDistance(laps("5k"), 1),
    laps10: formatDistance(laps("10k"), 0),
    lap: TRACK_LAP_M,
  };
  const graph = [
    articleJsonLd({ headline: tc("guides.distancesGuide.title"), description: tc("guides.distancesGuide.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.distancesGuide.name"), PATH)),
  ];
  const caption = tc("guides.distancesGuide.tableTitle");

  return (
    <>
      <ArticleLayout
        title={tc("guides.distancesGuide.name")}
        path={PATH}
        lead={tc("guides.distancesGuide.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.distancesGuide.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.distancesGuide.${key}` as ContentKey) }))}
        related={relatedForGuide("dystanse-biegowe")}
        faq={{ title: tc("guides.distancesGuide.faqTitle"), items: FAQ }}
      >
        <section className="flex flex-col gap-2">
          <SectionTitle size="lg">{caption}</SectionTitle>
          <p className="max-w-prose text-md text-ink">{tc("guides.distancesGuide.tableIntro")}</p>
          <Card>
            <ScrollRegion label={caption}>
              <table className="w-full text-md">
                <caption className="sr-only">{caption}</caption>
                <thead>
                  <tr className="border-b border-line text-left text-sm text-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.distancesGuide.colDistance")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.distancesGuide.colKm")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.distancesGuide.colMiles")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.distancesGuide.colLaps")}</th>
                    <th scope="col" className="py-2 font-medium">{tc("guides.distancesGuide.colPaceTable")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{tc(ROW_KEY[r.id])}</th>
                      <td className="py-2 pr-3 tabular-nums text-ink">{km(r.km)}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink">{formatDecimal(r.miles, 1)}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink">{formatDistance(r.laps, r.laps < 10 ? 2 : 1)}</td>
                      <td className="py-2">
                        <Link href={`/tabela-tempa/${r.paceTableSlug}`} className={INLINE_LINK}>{tc("guides.distancesGuide.paceTableLink")}</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </Card>
        </section>
        {SECTIONS.map((s) => (
          <section key={s} className="flex max-w-prose flex-col gap-2">
            <SectionTitle size="lg">{tc(`guides.distancesGuide.${s}Title` as ContentKey)}</SectionTitle>
            <p className="text-md text-ink">{tc(`guides.distancesGuide.${s}Body` as ContentKey, params)}</p>
          </section>
        ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
