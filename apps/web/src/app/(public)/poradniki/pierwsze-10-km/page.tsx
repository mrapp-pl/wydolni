import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/pierwsze-10-km";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("guides.first10k.title"),
  description: tc("guides.first10k.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.first10k.title"),
    description: tc("guides.first10k.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.first10k.title"),
    description: tc("guides.first10k.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.first10k.faq.q${n}`),
  a: tc(`guides.first10k.faq.a${n}`),
}));

/** First entry = the single "next step" card of ArticleLayout (chosen by hand); the rest sit under "Więcej". */
const TOOLS = [
  ["/plany/10-km", "toolPlan"],
  ["/kalkulatory/tempo-na-10-km", "toolPace"],
  ["/tabela-tempa/10-km", "toolTable"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["freq", "long", "pace", "split", "eve"] as const;
export const WEEKS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export default function First10kGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.first10k.title"),
      description: tc("guides.first10k.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.first10k.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.first10k.name")}
        path={PATH}
        lead={tc("guides.first10k.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.first10k.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.first10k.${key}` as ContentKey) }))}
        related={relatedForGuide("pierwsze-10-km")}
        faq={{ title: tc("guides.first10k.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.first10k.${s}Title`)}</h2>
          <p className="text-md text-ink">{tc(`guides.first10k.${s}Body`)}</p>
        </section>
      ))}
      <Card>
        <ResultTable
          caption={tc("guides.first10k.weeksCaption")}
          columns={[{ label: tc("guides.first10k.colWeek") }, { label: tc("guides.first10k.colLong") }]}
          rows={WEEKS.map((n) => [String(n), tc(`guides.first10k.week${n}`)])}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.first10k.weeksNote")}</p>
      </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
