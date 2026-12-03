import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/jak-zmierzyc-trase-biegowa";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["map", "line", "check", "loops"] as const;

export const metadata: Metadata = {
  title: tc("guides.measureRoute.title"),
  description: tc("guides.measureRoute.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.measureRoute.title"),
    description: tc("guides.measureRoute.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.measureRoute.title"),
    description: tc("guides.measureRoute.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.measureRoute.faq.q${n}`),
  a: tc(`guides.measureRoute.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/kalkulatory/ile-petli", "toolLoops"],
  ["/kalkulatory/korekta-trasy", "toolCourse"],
  ["/trasy", "toolRoutes"],
  ["/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", "toolGps"],
  ["/poradniki/bieznia-lekkoatletyczna", "toolTrack"],
];

export default function MeasureRouteGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.measureRoute.title"),
      description: tc("guides.measureRoute.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.measureRoute.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.measureRoute.name")}
        path={PATH}
        lead={tc("guides.measureRoute.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.measureRoute.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.measureRoute.${key}` as ContentKey) }))}
        related={relatedForGuide("jak-zmierzyc-trase-biegowa")}
        faq={{ title: tc("guides.measureRoute.faqTitle"), items: FAQ }}
      >
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.measureRoute.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.measureRoute.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
