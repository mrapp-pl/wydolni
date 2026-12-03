import type { Metadata } from "next";
import Link from "next/link";
import { ageBandRange, TYPICAL_AGE_BANDS } from "@wydolni/core/age-categories";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { calcPath } from "@/components/calc/registry";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { UpdatedOn } from "@/components/site/UpdatedOn";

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
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.ageCategories.title"),
    description: tc("guides.ageCategories.description"),
    images: [OG_IMAGE],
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
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.ageCategories.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.ageCategories.name")} lead={tc("guides.ageCategories.lead")} />
      <RelatedContent refs={relatedForGuide("kategorie-wiekowe-w-biegach")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.ageCategories.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.ageCategories.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.ageCategories.whatBody")}</p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.ageCategories.tableTitle")}</h2>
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
        <h2 className="text-lg font-semibold text-ink">{tc("guides.ageCategories.thinkTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["t1", "t2", "t3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.ageCategories.think.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.ageCategories.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.ageCategories.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.ageCategories.faqTitle")}</h2>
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
