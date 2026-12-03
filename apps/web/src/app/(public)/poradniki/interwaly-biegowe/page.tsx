import type { Metadata } from "next";
import Link from "next/link";
import { intervalSetKm, lapTimeSeconds } from "@wydolni/core/calculators";
import { round1 } from "@wydolni/core/round";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/interwaly-biegowe";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("guides.intervals.title"),
  description: tc("guides.intervals.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.intervals.title"),
    description: tc("guides.intervals.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: tc("guides.intervals.title"), description: tc("guides.intervals.description"), images: [OG_IMAGE] },
};

/** Cztery przykładowe zestawy: powtórzenia × odcinek (m) i klucz tekstów. */
export const SETS = [
  { reps: 8, meters: 200, name: "set1", rest: "restShort" },
  { reps: 6, meters: 400, name: "set2", rest: "restMedium" },
  { reps: 5, meters: 1000, name: "set3", rest: "restLong" },
  { reps: 3, meters: 1600, name: "set4", rest: "restXLong" },
] as const;

/** Tempa (s/km) w tabeli czasów odcinków: 6:00 … 4:00 co 30 s. */
export const PACES_SEC_PER_KM = [360, 330, 300, 270, 240] as const;
export const TABLE_SEGMENTS_M = [200, 400, 1000, 1600] as const;

const dec = (n: number) => String(round1(n)).replace(".", ",");

export function setRows() {
  return SETS.map((s) => ({ ...s, km: dec(intervalSetKm(s.reps, s.meters) ?? 0) }));
}

export function timeRows() {
  return PACES_SEC_PER_KM.map((pace) => ({
    pace: formatPace(pace),
    times: TABLE_SEGMENTS_M.map((m) => formatDuration(lapTimeSeconds(pace, m) ?? NaN)),
  }));
}

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.intervals.faq.q${n}`),
  a: tc(`guides.intervals.faq.a${n}`),
}));

const TOOLS = [
  ["/narzedzia/stoper-interwalow", "toolTimer"],
  ["/narzedzia/czasy-odcinkow", "toolTimes"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/kalkulatory/okrazenia-biezni", "toolTrack"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/slownik", "toolGlossary"],
] as const;

export default function IntervalsGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.intervals.title"),
      description: tc("guides.intervals.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.intervals.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.intervals.name")} lead={tc("guides.intervals.lead")} />
      <RelatedContent refs={relatedForGuide("interwaly-biegowe")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.intervals.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.intervals.whatBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.setsTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.intervals.setsBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.intervals.setsCaption")}
          columns={[
            { label: tc("guides.intervals.colSet") },
            { label: tc("guides.intervals.colReps") },
            { label: tc("guides.intervals.colSegment") },
            { label: tc("guides.intervals.colFast") },
            { label: tc("guides.intervals.colRest") },
          ]}
          rows={setRows().map((r) => [
            tc(`guides.intervals.${r.name}`),
            `${r.reps}×`,
            tc("guides.intervals.segmentMeters", { m: r.meters }),
            tc("guides.intervals.totalKm", { km: r.km }),
            tc(`guides.intervals.${r.rest}`),
          ])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.timesTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.intervals.timesBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.intervals.timesCaption")}
          columns={[
            { label: tc("guides.intervals.colPace") },
            { label: tc("guides.intervals.col200") },
            { label: tc("guides.intervals.col400") },
            { label: tc("guides.intervals.col1000") },
            { label: tc("guides.intervals.col1600") },
          ]}
          rows={timeRows().map((r) => [tc("guides.intervals.paceUnit", { pace: r.pace }), ...r.times])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.whenTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.intervals.whenBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.howTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.intervals.howBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.sourcesTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.intervals.sourcesBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.intervals.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.intervals.faqTitle")}</h2>
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
