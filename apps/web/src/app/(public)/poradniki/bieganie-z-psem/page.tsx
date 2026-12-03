import type { Metadata } from "next";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";

const PATH = "/poradniki/bieganie-z-psem";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.dogRun.title"),
  description: tc("guides.dogRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.dogRun.title"),
    description: tc("guides.dogRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.dogRun.title"),
    description: tc("guides.dogRun.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.dogRun.faq.q${n}`),
  a: tc(`guides.dogRun.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("heat"), "toolHeat"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/slownik", "toolGlossary"],
] as const;

type SectionName = "gear" | "start" | "surface" | "etiquette" | "race" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.dogRun.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.dogRun.${name}Body`)}</p>
    </section>
  );
}

export default function DogRunGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.dogRun.title"),
      description: tc("guides.dogRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.dogRun.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("bieganie-z-psem")}
        title={tc("guides.dogRun.name")}
        path={PATH}
        lead={tc("guides.dogRun.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.dogRun.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.dogRun.${key}` as ContentKey) }))}
        related={relatedForGuide("bieganie-z-psem")}
        faq={{ title: tc("guides.dogRun.faqTitle"), items: FAQ }}
      >
      <Section name="gear" />
      <Section name="start" />
      <Section name="surface" />
      <Section name="etiquette" />
      <Section name="race" />
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
