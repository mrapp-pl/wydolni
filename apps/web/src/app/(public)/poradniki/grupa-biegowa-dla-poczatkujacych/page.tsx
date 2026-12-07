import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/grupa-biegowa-dla-poczatkujacych";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.runningGroup.title"),
  description: tc("guides.runningGroup.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runningGroup.title"),
    description: tc("guides.runningGroup.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runningGroup.title"),
    description: tc("guides.runningGroup.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runningGroup.faq.q${n}`),
  a: tc(`guides.runningGroup.faq.a${n}`),
}));

const TOOLS = [
  ["/narzedzia/grupy-tempa", "toolPaceGroups"],
  ["/narzedzia/trening-grupowy", "toolGroupSession"],
  ["/dla-klubow", "toolClubs"],
  ["/poradniki/pierwszy-parkrun", "toolParkrun"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["find", "ask", "pace", "first", "etiquette"] as const;

export default function RaceResultsGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.runningGroup.title"),
      description: tc("guides.runningGroup.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.runningGroup.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("grupa-biegowa-dla-poczatkujacych")}
        title={tc("guides.runningGroup.name")}
        path={PATH}
        lead={tc("guides.runningGroup.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.runningGroup.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.runningGroup.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.runningGroup.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.runningGroup.${s}Title`)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.runningGroup.${s}Body`)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
