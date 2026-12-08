import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/jak-wybrac-klub-biegowy";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["pace", "beginners", "place", "cost", "ask", "bring", "own"] as const;

export const metadata: Metadata = {
  title: tc("guides.clubChoice.title"),
  description: tc("guides.clubChoice.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.clubChoice.title"),
    description: tc("guides.clubChoice.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.clubChoice.title"),
    description: tc("guides.clubChoice.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.clubChoice.faq.q${n}`),
  a: tc(`guides.clubChoice.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/trening-grupowy", "toolGroupSession"],
  ["/narzedzia/grupy-tempa", "toolPaceGroups"],
  ["/dla-klubow", "toolClubs"],
  ["/poradniki/grupa-biegowa-dla-poczatkujacych", "toolBeginners"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/slownik/tempo-rozmowne", "toolPaceTerm"],
  ["/slownik/parkrun", "toolParkrunTerm"],
];

export default function ClubChoiceGuidePage() {
  const graph = [
    articleJsonLd({ headline: tc("guides.clubChoice.title"), description: tc("guides.clubChoice.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.clubChoice.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        title={tc("guides.clubChoice.name")}
        path={PATH}
        lead={tc("guides.clubChoice.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.clubChoice.disclaimer")}
        related={relatedForGuide("jak-wybrac-klub-biegowy")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.clubChoice.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.clubChoice.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.clubChoice.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.clubChoice.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
