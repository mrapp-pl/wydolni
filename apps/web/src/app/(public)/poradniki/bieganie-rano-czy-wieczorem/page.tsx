import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/bieganie-rano-czy-wieczorem";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-04";
export const MODIFIED = "2026-12-04";

export const metadata: Metadata = {
  title: tc("guides.dayTime.title"),
  description: tc("guides.dayTime.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.dayTime.title"),
    description: tc("guides.dayTime.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.dayTime.title"),
    description: tc("guides.dayTime.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.dayTime.faq.q${n}`),
  a: tc(`guides.dayTime.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("heat"), "toolHeat"],
  [calcPath("daylight"), "toolDaylight"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/poradniki/ile-razy-w-tygodniu-biegac", "toolWeek"],
] as const;

type SectionName = "morning" | "evening" | "heat" | "routine" | "race" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <SectionTitle size="lg">{tc(`guides.dayTime.${name}Title`)}</SectionTitle>
      <p className="text-md text-ink">{tc(`guides.dayTime.${name}Body`)}</p>
    </section>
  );
}

export default function DayTimeGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.dayTime.title"),
      description: tc("guides.dayTime.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.dayTime.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("bieganie-rano-czy-wieczorem")}
        title={tc("guides.dayTime.name")}
        path={PATH}
        lead={tc("guides.dayTime.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.dayTime.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.dayTime.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.dayTime.faqTitle"), items: FAQ }}
      >
      <Section name="morning" />
      <Section name="evening" />
      <Section name="heat" />
      <Section name="routine" />
      <Section name="race" />
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
