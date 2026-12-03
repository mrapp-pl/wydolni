import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/zajac-na-zawodach";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["what", "time", "start", "style", "choose"] as const;

export const metadata: Metadata = {
  title: tc("guides.pacers.title"),
  description: tc("guides.pacers.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.pacers.title"),
    description: tc("guides.pacers.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.pacers.title"),
    description: tc("guides.pacers.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.pacers.faq.q${n}`),
  a: tc(`guides.pacers.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/tabliczka-tempa", "toolSign"],
  ["/tabela-tempa/polmaraton", "toolHalf"],
  ["/tabela-tempa/maraton", "toolMarathon"],
  ["/poradniki/jak-rozlozyc-tempo-na-dystansie", "toolSplits"],
  ["/slownik/pacemaker", "toolGlossary"],
];

export default function PacersGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.pacers.title"),
      description: tc("guides.pacers.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.pacers.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.pacers.name")}
        path={PATH}
        lead={tc("guides.pacers.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.pacers.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.pacers.${key}` as ContentKey) }))}
        related={relatedForGuide("zajac-na-zawodach")}
        faq={{ title: tc("guides.pacers.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.pacers.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.pacers.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
