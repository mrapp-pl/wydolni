import type { Metadata } from "next";
import Link from "next/link";
import { distanceForLaps, formatDecimal, formatDistance, trackLapsTable } from "@wydolni/core/calculators";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/bieznia-lekkoatletyczna";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";
export const TRACK_LAP_M = 400;
/** Przykład w tekście: 8 × 400 m. */
export const EXAMPLE_REPS = 8;

export const metadata: Metadata = {
  title: tc("guides.track.title"),
  description: tc("guides.track.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.track.title"),
    description: tc("guides.track.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.track.title"),
    description: tc("guides.track.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.track.faq.q${n}`),
  a: tc(`guides.track.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("trackLaps"), "toolLaps"],
  [calcPath("trackSplits"), "toolSplits"],
  [calcPath("intervalSession"), "toolInterval"],
  ["/narzedzia/stoper-interwalow", "toolTimer"],
  ["/slownik", "toolGlossary"],
];

/** Wiersze tabeli: dystans → okrążenia 400 m, liczone helperem z @wydolni/core. */
export function lapRows(): string[][] {
  return trackLapsTable(TRACK_LAP_M).map((r) => [tc(`guides.track.race.${r.id}`), formatDecimal(r.laps, 1)]);
}

export default function TrackGuidePage() {
  const exampleKm = formatDistance(distanceForLaps(EXAMPLE_REPS, TRACK_LAP_M) ?? 0);
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.track.title"),
      description: tc("guides.track.description"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
      publisher: publisherJsonLd(),
    },
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.track.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.track.name")} lead={tc("guides.track.lead")} />
      <RelatedContent refs={relatedForGuide("bieznia-lekkoatletyczna")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.track.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.track.lapsTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.track.lapsBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.track.tableCaption")}
          columns={[{ label: tc("guides.track.colDistance") }, { label: tc("guides.track.colLaps") }]}
          rows={lapRows()}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.track.tableNote")}</p>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.track.lanesTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.track.lanesBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.track.sessionTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.track.sessionBody", { laps: EXAMPLE_REPS, km: exampleKm })}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.track.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.track.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.track.faqTitle")}</h2>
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
