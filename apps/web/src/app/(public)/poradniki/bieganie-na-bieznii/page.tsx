import type { Metadata } from "next";
import Link from "next/link";
import { kmhPaceTable } from "@wydolni/core/calculators";
import { formatPace } from "@wydolni/core/time";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/bieganie-na-bieznii";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.treadmill.title"),
  description: tc("guides.treadmill.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.treadmill.title"),
    description: tc("guides.treadmill.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.treadmill.title"),
    description: tc("guides.treadmill.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.treadmill.faq.q${n}`),
  a: tc(`guides.treadmill.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/nachylenie-biezni", "toolIncline"],
  ["/kalkulatory/min-km-na-km-h", "toolSpeed"],
  ["/kalkulatory/tempo-na-podbiegach", "toolSlope"],
  ["/plany/od-zera-do-5-km", "toolPlan"],
  ["/poradniki/gdzie-biegac-nawierzchnie", "toolSurfaces"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["convert", "incline"] as const;
export const SPEEDS_KMH = { from: 8, to: 16, step: 1 } as const;

/** Wiersze tabeli: prędkość (km/h) → tempo (min/km), liczone helperem z @wydolni/core. */
export function speedRows(): string[][] {
  return kmhPaceTable(SPEEDS_KMH.from, SPEEDS_KMH.to, SPEEDS_KMH.step).map((r) => [String(r.kmh), formatPace(r.paceSecPerKm)]);
}

export default function RaceResultsGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.treadmill.title"),
      description: tc("guides.treadmill.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.treadmill.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.treadmill.name")} lead={tc("guides.treadmill.lead")} />
      <RelatedContent refs={relatedForGuide("bieganie-na-bieznii")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.treadmill.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.treadmill.${s}Title`)}</h2>
          <p className="text-md text-ink">{tc(`guides.treadmill.${s}Body`)}</p>
        </section>
      ))}
      <Card>
        <ResultTable
          caption={tc("guides.treadmill.tableCaption")}
          columns={[{ label: tc("guides.treadmill.colKmh") }, { label: tc("guides.treadmill.colPace") }]}
          rows={speedRows()}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.treadmill.tableNote")}</p>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.treadmill.startTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.treadmill.startBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.treadmill.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.treadmill.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.treadmill.faqTitle")}</h2>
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
