import type { Metadata } from "next";
import { evenSplits, paceBand, predictionTable } from "@wydolni/core/calculators";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { round1 } from "@wydolni/core/round";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/pierwszy-polmaraton";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.firstHalf.title"),
  description: tc("guides.firstHalf.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.firstHalf.title"),
    description: tc("guides.firstHalf.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: tc("guides.firstHalf.title"), description: tc("guides.firstHalf.description"), images: [OG_IMAGE] },
};

/** Wyniki na 10 km (s) w tabeli celu: 45:00 … 65:00 co 5 minut. */
export const TEN_K_SECONDS = [2700, 3000, 3300, 3600, 3900] as const;
/** Przykładowe cele na półmaraton (s): 2:15:00, 2:00:00, 1:45:00. */
export const GOAL_SECONDS = [8100, 7200, 6300] as const;
/** Przykład negative splitu: cel i różnica między połowami (%). */
export const NEGATIVE_GOAL_SECONDS = 7200;
export const NEGATIVE_PERCENT = 2;

const HM_KM = DISTANCE_KM.hm;

/** Przedział czasu półmaratonu dla wyniku na 10 km — dane z core, bez własnej arytmetyki. */
export function halfRows() {
  return TEN_K_SECONDS.flatMap((s) => {
    const row = predictionTable(s, DISTANCE_KM["10k"], [HM_KM])[0];
    return row
      ? [{ tenK: formatDuration(s), range: `${formatDuration(Math.round(row.prediction.range.fast))} – ${formatDuration(Math.round(row.prediction.range.slow))}` }]
      : [];
  });
}

export function splitRows() {
  return GOAL_SECONDS.map((goal) => {
    const points = evenSplits(HM_KM, goal, 5).map((p) => formatDuration(Math.round(p.elapsedSeconds)));
    return { goal: formatDuration(goal), pace: formatPace(goal / HM_KM), points };
  });
}

export function negativeRows() {
  return paceBand({ distanceKm: HM_KM, timeSeconds: NEGATIVE_GOAL_SECONDS, stepKm: 5, negativePercent: NEGATIVE_PERCENT }).map((r) => ({
    from: r.distanceKm - r.segmentKm,
    to: r.distanceKm,
    pace: formatPace(r.paceSecPerKm),
    elapsed: formatDuration(Math.round(r.elapsedSeconds)),
  }));
}

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.firstHalf.faq.q${n}`),
  a: tc(`guides.firstHalf.faq.a${n}`),
}));

/** First entry = the single "next step" card of ArticleLayout (chosen by hand); the rest sit under "Więcej". */
const TOOLS = [
  ["/plan-na-cel", "toolGoalPlan"],
  ["/kalkulatory/prognoza-wyniku", "toolPredict"],
  ["/kalkulatory/czas-polmaratonu-z-tempa", "toolHalfPace"],
  ["/narzedzia/tabliczka-tempa", "toolBand"],
  ["/narzedzia/negative-split", "toolSplit"],
  ["/narzedzia/karta-startu", "toolCard"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/poradniki/jaki-dystans-na-pierwszy-start", "toolWhichDistance"],
] as const;

const km = (n: number) => String(round1(n)).replace(".", ",");

export default function FirstHalfGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.firstHalf.title"),
      description: tc("guides.firstHalf.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.firstHalf.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.firstHalf.name")}
        path={PATH}
        lead={tc("guides.firstHalf.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.firstHalf.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.firstHalf.${key}` as ContentKey) }))}
        related={relatedForGuide("pierwszy-polmaraton")}
        faq={{ title: tc("guides.firstHalf.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstHalf.goalTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstHalf.goalBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.firstHalf.goalCaption")}
          columns={[{ label: tc("guides.firstHalf.colTenK") }, { label: tc("guides.firstHalf.colHalfRange") }]}
          rows={halfRows().map((r) => [r.tenK, r.range])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstHalf.splitTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstHalf.splitBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.firstHalf.splitCaption")}
          columns={[
            { label: tc("guides.firstHalf.colGoal") },
            { label: tc("guides.firstHalf.colPace") },
            { label: tc("guides.firstHalf.colKm5") },
            { label: tc("guides.firstHalf.colKm10") },
            { label: tc("guides.firstHalf.colKm15") },
            { label: tc("guides.firstHalf.colKm20") },
            { label: tc("guides.firstHalf.colFinish") },
          ]}
          rows={splitRows().map((r) => [r.goal, tc("guides.firstHalf.paceUnit", { pace: r.pace }), ...r.points])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstHalf.evenTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstHalf.evenBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.firstHalf.negativeCaption")}
          columns={[
            { label: tc("guides.firstHalf.colSegment") },
            { label: tc("guides.firstHalf.colPace") },
            { label: tc("guides.firstHalf.colFinish") },
          ]}
          rows={negativeRows().map((r) => [
            tc("guides.firstHalf.segmentRange", { from: km(r.from), to: km(r.to) }),
            tc("guides.firstHalf.paceUnit", { pace: r.pace }),
            r.elapsed,
          ])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstHalf.startMistakeTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstHalf.startMistakeBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstHalf.sourcesTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstHalf.sourcesBody")}</p>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
