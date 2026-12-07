import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/sztafeta-jak-zorganizowac";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["formats", "legs", "handover", "total"] as const;

export const metadata: Metadata = {
  title: tc("guides.relayGuide.title"),
  description: tc("guides.relayGuide.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.relayGuide.title"),
    description: tc("guides.relayGuide.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.relayGuide.title"),
    description: tc("guides.relayGuide.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.relayGuide.faq.q${n}`),
  a: tc(`guides.relayGuide.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/sztafeta", "toolRelay"],
  ["/narzedzia/grupy-tempa", "toolGroups"],
  ["/tabela-tempa", "toolTables"],
  ["/dla-klubow", "toolClubs"],
  ["/narzedzia/planer-wydarzenia", "toolPlanner"],
  ["/slownik/sztafeta", "toolGlossary"],
];

export default function RelayGuidePage() {
  const graph = [
    articleJsonLd({ headline: tc("guides.relayGuide.title"), description: tc("guides.relayGuide.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.relayGuide.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.relayGuide.name")}
        path={PATH}
        lead={tc("guides.relayGuide.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.relayGuide.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.relayGuide.${key}` as ContentKey) }))}
        related={relatedForGuide("sztafeta-jak-zorganizowac")}
        faq={{ title: tc("guides.relayGuide.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.relayGuide.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.relayGuide.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
