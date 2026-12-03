import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/odbior-pakietu-startowego";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["dayBefore", "pack", "check", "morning"] as const;

export const metadata: Metadata = {
  title: tc("guides.racePack.title"),
  description: tc("guides.racePack.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.racePack.title"),
    description: tc("guides.racePack.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.racePack.title"),
    description: tc("guides.racePack.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.racePack.faq.q${n}`),
  a: tc(`guides.racePack.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/narzedzia/karta-startu", "toolCard"],
  ["/poradniki/co-zabrac-na-zawody-biegowe", "toolChecklist"],
  ["/starty", "toolStarty"],
  ["/slownik", "toolGlossary"],
];

export default function RacePackGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.racePack.title"),
      description: tc("guides.racePack.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.racePack.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.racePack.name")}
        path={PATH}
        lead={tc("guides.racePack.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.racePack.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.racePack.${key}` as ContentKey) }))}
        related={relatedForGuide("odbior-pakietu-startowego")}
        faq={{ title: tc("guides.racePack.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.racePack.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.racePack.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
