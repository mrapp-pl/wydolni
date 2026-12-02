import type { Metadata } from "next";
import Link from "next/link";
import { runCommute } from "@wydolni/core/run-commute";
import { formatDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/bieganie-do-pracy-poradnik";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["route", "time", "bag", "trial"] as const;

export const metadata: Metadata = {
  title: tc("guides.runCommute.title"),
  description: tc("guides.runCommute.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runCommute.title"),
    description: tc("guides.runCommute.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runCommute.title"),
    description: tc("guides.runCommute.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runCommute.faq.q${n}`),
  a: tc(`guides.runCommute.faq.a${n}`),
}));

/** Przykład liczony przez rdzeń: 5 km w jedną stronę, tempo 6:00/km, 2 dni w tygodniu, 46 tygodni w roku. */
export const EXAMPLE = { oneWayKm: 5, paceSPerKm: 360, daysPerWeek: 2, weeksPerYear: 46 } as const;

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("runCommute"), "toolCalc"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/tabela-tempa/ile-krokow", "toolSteps"],
  [calcPath("pace"), "toolPace"],
  ["/slownik", "toolGlossary"],
];

export default function RunCommuteGuidePage() {
  const ex = runCommute(EXAMPLE)!;
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.runCommute.title"),
      description: tc("guides.runCommute.description"),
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
      { name: tc("guides.runCommute.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.runCommute.name")} lead={tc("guides.runCommute.lead")} />
      <RelatedContent refs={relatedForGuide("bieganie-do-pracy-poradnik")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.runCommute.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.runCommute.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.runCommute.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runCommute.exampleTitle")}</h2>
        <p className="max-w-prose text-md text-ink">
          {tc("guides.runCommute.exampleBody", {
            km: formatDecimal(EXAMPLE.oneWayKm, 0),
            pace: formatPace(EXAMPLE.paceSPerKm),
            oneWay: formatDuration(ex.oneWaySeconds),
            daily: formatDuration(ex.dailySeconds),
            days: String(EXAMPLE.daysPerWeek),
            weeklyKm: formatDecimal(ex.weeklyKm, 0),
            yearlyKm: formatDecimal(ex.yearlyKm, 0),
          })}
        </p>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runCommute.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.runCommute.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runCommute.faqTitle")}</h2>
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
