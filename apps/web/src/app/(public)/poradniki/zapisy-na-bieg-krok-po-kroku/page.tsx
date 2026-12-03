import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/zapisy-na-bieg-krok-po-kroku";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["choose", "rules", "fee", "remind", "proof"] as const;

export const metadata: Metadata = {
  title: tc("guides.raceSignup.title"),
  description: tc("guides.raceSignup.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.raceSignup.title"),
    description: tc("guides.raceSignup.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.raceSignup.title"),
    description: tc("guides.raceSignup.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.raceSignup.faq.q${n}`),
  a: tc(`guides.raceSignup.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/kalendarz-biegowy", "toolCalendar"],
  ["/starty", "toolStarty"],
  [calcPath("predict"), "toolPredict"],
  ["/poradniki/nie-dostalem-numeru", "toolNoBib"],
  ["/poradniki/jaki-dystans-na-pierwszy-start", "toolFirst"],
];

export default function RaceSignupGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.raceSignup.title"),
      description: tc("guides.raceSignup.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.raceSignup.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.raceSignup.name")}
        path={PATH}
        lead={tc("guides.raceSignup.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.raceSignup.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.raceSignup.${key}` as ContentKey) }))}
        related={relatedForGuide("zapisy-na-bieg-krok-po-kroku")}
        faq={{ title: tc("guides.raceSignup.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.raceSignup.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.raceSignup.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
