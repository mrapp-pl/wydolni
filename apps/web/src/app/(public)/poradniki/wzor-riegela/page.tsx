import type { Metadata } from "next";
import { riegel } from "@wydolni/core/predict";
import { formatDuration } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/wzor-riegela";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-01";
export const MODIFIED = "2026-12-01";

export const metadata: Metadata = {
  title: tc("guides.riegel.title"),
  description: tc("guides.riegel.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.riegel.title"),
    description: tc("guides.riegel.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: { card: "summary_large_image", title: tc("guides.riegel.title"), description: tc("guides.riegel.description") },
};

const HALF_KM = 21.0975;
const MARATHON_KM = 42.195;

/** Wyniki wyjściowe do tabeli: dystans (km) i czas (s). Pierwszy wiersz to przykład z tekstu. */
export const BASES = [
  { km: 10, seconds: 50 * 60 },
  { km: 10, seconds: 45 * 60 },
  { km: 10, seconds: 60 * 60 },
  { km: 5, seconds: 25 * 60 },
] as const;

const fmt = (km: number, seconds: number, to: number) => formatDuration(Math.round(riegel(seconds, km, to) ?? NaN));

export function riegelRows() {
  return BASES.map((b) => ({
    from: `${b.km} km / ${formatDuration(b.seconds)}`,
    km: b.km,
    seconds: b.seconds,
    half: fmt(b.km, b.seconds, HALF_KM),
    marathon: fmt(b.km, b.seconds, MARATHON_KM),
  }));
}

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.riegel.faq.q${n}`),
  a: tc(`guides.riegel.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/prognoza-wyniku", "toolPredict"],
  ["/kalkulatory/prognoza-maratonu", "toolMarathon"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/poradniki/pierwszy-polmaraton", "toolHalf"],
  ["/tabela-przeliczen-wynikow", "toolConversion"],
  ["/slownik", "toolGlossary"],
] as const;

export default function RiegelGuidePage() {
  const ex = riegelRows()[0]!;
  const graph = [
    articleJsonLd({
      headline: tc("guides.riegel.title"),
      description: tc("guides.riegel.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.riegel.name"), PATH)),
  ];
  const sec = (title: string, body: string) => (
    <section className="flex max-w-prose flex-col gap-2">
      <SectionTitle size="lg">{title}</SectionTitle>
      <p className="text-md text-ink">{body}</p>
    </section>
  );

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("wzor-riegela")}
        title={tc("guides.riegel.name")}
        path={PATH}
        lead={tc("guides.riegel.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.riegel.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.riegel.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.riegel.faqTitle"), items: FAQ }}
      >
      {sec(tc("guides.riegel.whatTitle"), tc("guides.riegel.whatBody"))}
      {sec(
        tc("guides.riegel.exampleTitle"),
        tc("guides.riegel.exampleBody", { time10: formatDuration(ex.seconds), timeHm: ex.half, timeM: ex.marathon }),
      )}
      {sec(tc("guides.riegel.tableTitle"), tc("guides.riegel.tableBody"))}
      <Card>
        <ResultTable
          caption={tc("guides.riegel.tableCaption")}
          columns={[
            { label: tc("guides.riegel.colResult") },
            { label: tc("guides.riegel.colHm") },
            { label: tc("guides.riegel.colMarathon") },
          ]}
          rows={riegelRows().map((r) => [
            tc("guides.riegel.resultLabel", { km: r.km, time: formatDuration(r.seconds) }),
            r.half,
            r.marathon,
          ])}
        />
      </Card>
      {sec(tc("guides.riegel.limitsTitle"), tc("guides.riegel.limitsBody"))}
      {sec(tc("guides.riegel.useTitle"), tc("guides.riegel.useBody"))}
      {sec(tc("guides.riegel.sourcesTitle"), tc("guides.riegel.sourcesBody"))}
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
