import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/etykieta-biegacza";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["side", "group", "dog", "bike", "headphones", "race", "clean"] as const;

export const metadata: Metadata = {
  title: tc("guides.runningEtiquette.title"),
  description: tc("guides.runningEtiquette.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runningEtiquette.title"),
    description: tc("guides.runningEtiquette.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runningEtiquette.title"),
    description: tc("guides.runningEtiquette.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runningEtiquette.faq.q${n}`),
  a: tc(`guides.runningEtiquette.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/grupy-tempa", "toolPaceGroups"],
  ["/poradniki/jak-wybrac-klub-biegowy", "toolClubGuide"],
  ["/poradniki/bieganie-z-psem", "toolDog"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/poradniki/pierwszy-parkrun", "toolParkrun"],
  ["/poradniki/fale-startowe-na-biegu", "toolWaves"],
];

export default function RunningEtiquetteGuidePage() {
  const graph = [
    articleJsonLd({ headline: tc("guides.runningEtiquette.title"), description: tc("guides.runningEtiquette.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.runningEtiquette.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        title={tc("guides.runningEtiquette.name")}
        path={PATH}
        lead={tc("guides.runningEtiquette.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.runningEtiquette.disclaimer")}
        related={relatedForGuide("etykieta-biegacza")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.runningEtiquette.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.runningEtiquette.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.runningEtiquette.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.runningEtiquette.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
