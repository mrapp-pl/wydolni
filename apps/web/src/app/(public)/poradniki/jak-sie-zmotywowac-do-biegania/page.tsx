import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";

const PATH = "/poradniki/jak-sie-zmotywowac-do-biegania";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-05";
export const MODIFIED = "2026-12-05";

export const metadata: Metadata = {
  title: tc("guides.motivation.title"),
  description: tc("guides.motivation.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.motivation.title"),
    description: tc("guides.motivation.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.motivation.title"),
    description: tc("guides.motivation.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.motivation.faq.q${n}`),
  a: tc(`guides.motivation.faq.a${n}`),
}));

const TOOLS = [
  ["/plany/od-zera-do-5-km", "toolPlan"],
  ["/kalkulatory/wyzwanie-4-tygodnie", "toolChallenge"],
  ["/postanowienie", "toolResolution"],
  ["/odznaka", "toolBadge"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
] as const;

type SectionName = "rule" | "schedule" | "easy" | "goal" | "slump" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.motivation.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.motivation.${name}Body`)}</p>
    </section>
  );
}

export default function MotivationGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.motivation.title"),
      description: tc("guides.motivation.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.motivation.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        related={relatedForGuide("jak-sie-zmotywowac-do-biegania")}
        title={tc("guides.motivation.name")}
        path={PATH}
        lead={tc("guides.motivation.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.motivation.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.motivation.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.motivation.faqTitle"), items: FAQ }}
      >
      <Section name="rule" />
      <Section name="schedule" />
      <Section name="easy" />
      <Section name="goal" />
      <Section name="slump" />
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
