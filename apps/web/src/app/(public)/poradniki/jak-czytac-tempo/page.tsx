import type { Metadata } from "next";
import Link from "next/link";
import { formatDecimal, paceFromSpeedKmh, solvePaceTimeDistance, speedKmh } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/jak-czytac-tempo";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Dane przykładów: tempo 6:00, prędkość 12 km/h, tempo 5:30 na 10 km. */
export const EXAMPLES = { paceSec: 360, kmh: 12, racePaceSec: 330, raceKm: 10 } as const;

export const metadata: Metadata = {
  title: tc("guides.readPace.title"),
  description: tc("guides.readPace.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.readPace.title"),
    description: tc("guides.readPace.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.readPace.title"),
    description: tc("guides.readPace.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.readPace.faq.q${n}`),
  a: tc(`guides.readPace.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/tabela-tempa/km-h-na-min-km", "toolTable"],
  [calcPath("pace"), "toolPace"],
  [calcPath("speed"), "toolSpeed"],
  [calcPath("treadmill"), "toolTreadmill"],
  ["/slownik", "toolGlossary"],
];

/** Trzy przykłady liczone helperami z @wydolni/core (zdania z `guides.readPace.ex1…ex3`). */
export function exampleSentences(): string[] {
  const kmh1 = speedKmh(EXAMPLES.paceSec) ?? 0;
  const pace2 = paceFromSpeedKmh(EXAMPLES.kmh) ?? 0;
  const solved = solvePaceTimeDistance({ solveFor: "time", distanceKm: EXAMPLES.raceKm, paceSecPerKm: EXAMPLES.racePaceSec });
  return [
    tc("guides.readPace.ex1", { pace: formatPace(EXAMPLES.paceSec), kmh: formatDecimal(kmh1, 1) }),
    tc("guides.readPace.ex2", { kmh: formatDecimal(EXAMPLES.kmh, 1), pace: formatPace(pace2) }),
    tc("guides.readPace.ex3", {
      pace: formatPace(EXAMPLES.racePaceSec),
      km: EXAMPLES.raceKm,
      time: formatDuration(solved?.timeSeconds ?? Number.NaN),
    }),
  ];
}

export default function ReadPaceGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.readPace.title"),
      description: tc("guides.readPace.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.readPace.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.readPace.name")} lead={tc("guides.readPace.lead")} />
      <RelatedContent refs={relatedForGuide("jak-czytac-tempo")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.readPace.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPace.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.readPace.whatBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPace.examplesTitle")}</h2>
        <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5">
          {exampleSentences().map((s) => (
            <li key={s} className="text-md text-ink">{s}</li>
          ))}
        </ol>
        <p className="mt-2 text-sm text-muted">{tc("guides.readPace.examplesNote")}</p>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPace.mistakesTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["m1", "m2", "m3"] as const).map((m) => (
            <li key={m} className="text-md text-ink">{tc(`guides.readPace.mistakes.${m}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPace.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.readPace.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPace.faqTitle")}</h2>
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
