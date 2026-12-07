import type { Metadata } from "next";
import { t10kFromResult, zonePace } from "@wydolni/core/paces";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/jak-wolno-biegac";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-05";

export const SECTIONS = ["talk", "effort", "share", "runwalk"] as const;

export const metadata: Metadata = {
  title: tc("guides.easyPace.title"),
  description: tc("guides.easyPace.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.easyPace.title"),
    description: tc("guides.easyPace.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.easyPace.title"),
    description: tc("guides.easyPace.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.easyPace.faq.q${n}`),
  a: tc(`guides.easyPace.faq.a${n}`),
}));

/** Przykład liczony przez rdzeń: wynik 5 km w 25:00 → tempo spokojnego biegu (strefa E). */
export const EXAMPLE = { kind: "5k", timeSeconds: 1500 } as const;

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("trainingPaces"), "toolPaces"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  [calcPath("intensitySplit"), "toolSplit"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/poradniki/jak-oddychac-podczas-biegania", "toolBreathing"],
  ["/poradniki/jak-czytac-plan-treningowy", "toolPlan"],
  ["/poradniki/tempo-konwersacyjne-test-mowienia", "toolTalkTest"],
  ["/slownik/tempo-rozmowne", "toolGlossary"],
];

export default function EasyPaceGuidePage() {
  const easy = zonePace(t10kFromResult(EXAMPLE) ?? 0, "E");
  const graph = [
    articleJsonLd({
      headline: tc("guides.easyPace.title"),
      description: tc("guides.easyPace.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.easyPace.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        related={relatedForGuide("jak-wolno-biegac")}
        title={tc("guides.easyPace.name")}
        path={PATH}
        lead={tc("guides.easyPace.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.easyPace.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.easyPace.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.easyPace.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{tc(`guides.easyPace.${s}Title` as ContentKey)}</SectionTitle>
          <p className="text-md text-ink">{tc(`guides.easyPace.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card className="flex flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.easyPace.exampleTitle")}</SectionTitle>
        <p className="max-w-prose text-md text-ink">
          {tc("guides.easyPace.exampleBody", { time: formatDuration(EXAMPLE.timeSeconds), fast: formatPace(easy.fast), slow: formatPace(easy.slow) })}
        </p>
      </Card>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
