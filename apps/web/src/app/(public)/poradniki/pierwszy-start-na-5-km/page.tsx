import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/pierwszy-start-na-5-km";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.firstRace5k.title"),
  description: tc("guides.firstRace5k.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.firstRace5k.title"),
    description: tc("guides.firstRace5k.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.firstRace5k.faq.q${n}`),
  a: tc(`guides.firstRace5k.faq.a${n}`),
}));

const ROWS = ["d7", "d4", "d2", "d1", "d0"] as const;

/** First entry = the single "next step" card of ArticleLayout (chosen by hand); the rest sit under "Więcej". */
const TOOLS = [
  ["/plany/od-zera-do-5-km", "toolPlan"],
  ["/narzedzia/karta-startu", "toolCard"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/kalkulatory/tempo-czas-dystans", "toolPace"],
  ["/kalkulatory/prognoza-wyniku", "toolPredict"],
  ["/poradniki/jaki-dystans-na-pierwszy-start", "toolWhichDistance"],
] as const;

export default function FirstRace5kGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.firstRace5k.title"),
      description: tc("guides.firstRace5k.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.firstRace5k.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.firstRace5k.name")}
        path={PATH}
        lead={tc("guides.firstRace5k.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.firstRace5k.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.firstRace5k.${key}` as ContentKey) }))}
        related={relatedForGuide("pierwszy-start-na-5-km")}
        faq={{ title: tc("guides.firstRace5k.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.weekTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstRace5k.weekBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.firstRace5k.weekCaption")}
          columns={[{ label: tc("guides.firstRace5k.colWhen") }, { label: tc("guides.firstRace5k.colWhat") }]}
          rows={ROWS.map((r) => [tc(`guides.firstRace5k.rows.${r}When`), tc(`guides.firstRace5k.rows.${r}What`)])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.paceTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstRace5k.paceBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.sourcesTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstRace5k.sourcesBody")}</p>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
