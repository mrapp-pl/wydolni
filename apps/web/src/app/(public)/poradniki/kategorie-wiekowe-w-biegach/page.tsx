import type { Metadata } from "next";
import { ageBandRange, TYPICAL_AGE_BANDS } from "@wydolni/core/age-categories";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { calcPath } from "@/components/calc/registry";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/kategorie-wiekowe-w-biegach";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.ageCategories.title"),
  description: tc("guides.ageCategories.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.ageCategories.title"),
    description: tc("guides.ageCategories.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.ageCategories.title"),
    description: tc("guides.ageCategories.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.ageCategories.faq.q${n}`),
  a: tc(`guides.ageCategories.faq.a${n}`),
}));

const TOOLS = [
  ["/poradniki/jak-czytac-wyniki-zawodow", "toolResults"],
  [calcPath("netTime"), "toolNet"],
  ["/slownik/klasyfikacja-open", "toolOpen"],
  ["/slownik/kategoria-wiekowa", "toolAge"],
] as const;

export default function AgeCategoriesGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.ageCategories.title"),
      description: tc("guides.ageCategories.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.ageCategories.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("kategorie-wiekowe-w-biegach")}
        title={tc("guides.ageCategories.name")}
        path={PATH}
        lead={tc("guides.ageCategories.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.ageCategories.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.ageCategories.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.ageCategories.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.ageCategories.whatTitle")}</SectionTitle>
        <p className="text-md text-ink">{tc("guides.ageCategories.whatBody")}</p>
      </section>
      <SectionTitle size="lg">{tc("guides.ageCategories.tableTitle")}</SectionTitle>
      <Card>
        <ScrollRegion label={tc("guides.ageCategories.tableCaption")}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{tc("guides.ageCategories.tableCaption")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.ageCategories.colAge")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.ageCategories.colMen")}</th>
                <th scope="col" className="py-2 font-medium">{tc("guides.ageCategories.colWomen")}</th>
              </tr>
            </thead>
            <tbody>
              {TYPICAL_AGE_BANDS.map((band) => (
                <tr key={band.code} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{ageBandRange(band)}</th>
                  <td className="py-2 pr-3 tabular-nums text-ink">M{band.code}</td>
                  <td className="py-2 tabular-nums text-ink">K{band.code}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <p className="max-w-prose text-sm text-muted">{tc("guides.ageCategories.tableNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.ageCategories.thinkTitle")}</SectionTitle>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["t1", "t2", "t3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.ageCategories.think.${k}`)}</li>
          ))}
        </ul>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
