import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/fale-startowe-na-biegu";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["what", "assign", "choose", "late", "morning"] as const;

export const metadata: Metadata = {
  title: tc("guides.startWaves.title"),
  description: tc("guides.startWaves.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.startWaves.title"),
    description: tc("guides.startWaves.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.startWaves.title"),
    description: tc("guides.startWaves.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.startWaves.faq.q${n}`),
  a: tc(`guides.startWaves.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("predict"), "toolPredict"],
  [calcPath("netTime"), "toolNet"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/poradniki/odbior-pakietu-startowego", "toolPack"],
  ["/slownik/fala-startowa", "toolWave"],
];

export default function StartWavesGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.startWaves.title"),
      description: tc("guides.startWaves.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.startWaves.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.startWaves.name")}
        path={PATH}
        lead={tc("guides.startWaves.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.startWaves.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.startWaves.${key}` as ContentKey) }))}
        related={relatedForGuide("fale-startowe-na-biegu")}
        faq={{ title: tc("guides.startWaves.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.startWaves.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.startWaves.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
