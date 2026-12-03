import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/dziennik-biegowy";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["what", "where", "review", "use", "traps"] as const;

export const metadata: Metadata = {
  title: tc("guides.runningLog.title"),
  description: tc("guides.runningLog.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runningLog.title"),
    description: tc("guides.runningLog.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runningLog.title"),
    description: tc("guides.runningLog.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runningLog.faq.q${n}`),
  a: tc(`guides.runningLog.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("pace"), "toolPace"],
  [calcPath("predict"), "toolPredict"],
  [calcPath("weeklyVolume"), "toolWeekly"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/slownik", "toolGlossary"],
];

export default function RunningLogGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.runningLog.title"),
      description: tc("guides.runningLog.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.runningLog.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.runningLog.name")}
        path={PATH}
        lead={tc("guides.runningLog.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.runningLog.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.runningLog.${key}` as ContentKey) }))}
        related={relatedForGuide("dziennik-biegowy")}
        faq={{ title: tc("guides.runningLog.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.runningLog.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.runningLog.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
