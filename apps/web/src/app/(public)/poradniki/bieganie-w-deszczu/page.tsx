import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/bieganie-w-deszczu";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["layers", "shoes", "route", "pace", "planb"] as const;

export const metadata: Metadata = {
  title: tc("guides.rain.title"),
  description: tc("guides.rain.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.rain.title"),
    description: tc("guides.rain.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.rain.title"),
    description: tc("guides.rain.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.rain.faq.q${n}`),
  a: tc(`guides.rain.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/poradniki/ubior-na-bieganie-zima", "toolWinter"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/poradniki/bieganie-na-bieznii", "toolTreadmill"],
];

export default function RainGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.rain.title"),
      description: tc("guides.rain.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.rain.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.rain.name")}
        path={PATH}
        lead={tc("guides.rain.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.rain.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.rain.${key}` as ContentKey) }))}
        related={relatedForGuide("bieganie-w-deszczu")}
        faq={{ title: tc("guides.rain.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.rain.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.rain.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
