import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/pierwszy-maraton";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.firstMarathon.title"),
  description: tc("guides.firstMarathon.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.firstMarathon.title"),
    description: tc("guides.firstMarathon.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.firstMarathon.title"),
    description: tc("guides.firstMarathon.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.firstMarathon.faq.q${n}`),
  a: tc(`guides.firstMarathon.faq.a${n}`),
}));

const TOOLS = [
  ["/plan-na-cel", "toolPlan"],
  ["/plany/maraton", "toolPlanPage"],
  ["/poradniki/tapering-przed-maratonem", "toolTaperGuide"],
  ["/poradniki/ile-tygodni-przygotowan", "toolWeeks"],
  ["/poradniki/jak-rozlozyc-tempo-na-dystansie", "toolPacing"],
  ["/poradniki/jak-czytac-opaske-tempa", "toolBand"],
  [calcPath("marathon"), "toolPredict"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/tempo/maraton-4-00", "toolTempo"],
  ["/slownik/sciana-maratonska", "toolWall"],
] as const;

export default function FirstMarathonGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.firstMarathon.title"),
      description: tc("guides.firstMarathon.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.firstMarathon.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("pierwszy-maraton")}
        title={tc("guides.firstMarathon.name")}
        path={PATH}
        lead={tc("guides.firstMarathon.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.firstMarathon.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.firstMarathon.${key}` as ContentKey) }))}
        related={relatedForGuide("pierwszy-maraton")}
        faq={{ title: tc("guides.firstMarathon.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s1Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s1Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s2Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s2Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s3Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s3Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s4Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s4Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s5Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s5Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s6Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s6Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s7Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s7Body")}</p>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
