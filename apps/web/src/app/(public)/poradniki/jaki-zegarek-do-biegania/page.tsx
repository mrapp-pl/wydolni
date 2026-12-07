import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/jaki-zegarek-do-biegania";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.watchBuy.title"),
  description: tc("guides.watchBuy.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.watchBuy.title"),
    description: tc("guides.watchBuy.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.watchBuy.title"),
    description: tc("guides.watchBuy.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.watchBuy.faq.q${n}`),
  a: tc(`guides.watchBuy.faq.a${n}`),
}));

const TOOLS = [
  ["/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", "toolExtraKm"],
  [calcPath("watchPace"), "toolWatchPace"],
  ["/poradniki/jak-czytac-tempo", "toolPace"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
] as const;

type SectionName = "why" | "gps" | "features" | "skip" | "start";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <SectionTitle size="lg">{tc(`guides.watchBuy.${name}Title`)}</SectionTitle>
      <p className="text-md text-ink">{tc(`guides.watchBuy.${name}Body`)}</p>
    </section>
  );
}

export default function WatchBuyGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.watchBuy.title"),
      description: tc("guides.watchBuy.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.watchBuy.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("jaki-zegarek-do-biegania")}
        title={tc("guides.watchBuy.name")}
        path={PATH}
        lead={tc("guides.watchBuy.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.watchBuy.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.watchBuy.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.watchBuy.faqTitle"), items: FAQ }}
      >
      <Section name="why" />
      <Section name="gps" />
      <Section name="features" />
      <Section name="skip" />
      <Section name="start" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
