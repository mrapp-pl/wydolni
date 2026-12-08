import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/jak-wybrac-buty-biegowe";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.shoes.title"),
  description: tc("guides.shoes.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.shoes.title"),
    description: tc("guides.shoes.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.shoes.title"),
    description: tc("guides.shoes.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.shoes.faq.q${n}`),
  a: tc(`guides.shoes.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("shoeCost"), "toolShoeCost"],
  ["/kalkulatory/co-zalozyc-na-bieg", "toolOutfit"],
  ["/poradniki/koszt-butow-na-kilometr", "toolCostGuide"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/plany", "toolPlans"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["surface", "cushion", "size", "fitting", "replace"] as const;

export default function ShoesGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.shoes.title"),
      description: tc("guides.shoes.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.shoes.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("jak-wybrac-buty-biegowe")}
        title={tc("guides.shoes.name")}
        path={PATH}
        lead={tc("guides.shoes.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.shoes.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.shoes.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.shoes.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.shoes.${s}Title`)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.shoes.${s}Body`)}</p>
        </section>
      ))}
      <Card>
        <SectionTitle size="lg">{tc("guides.shoes.checklistTitle")}</SectionTitle>
        <ul className="mt-2 list-disc pl-5 text-md text-ink">
          {(["c1", "c2", "c3", "c4", "c5"] as const).map((k) => (
            <li key={k}>{tc(`guides.shoes.checklist.${k}`)}</li>
          ))}
        </ul>
      </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
