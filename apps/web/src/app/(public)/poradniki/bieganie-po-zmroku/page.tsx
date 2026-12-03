import type { Metadata } from "next";
import { daylightForDay, formatClockMinutes, formatDayLength } from "@wydolni/core/daylight";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";

const PATH = "/poradniki/bieganie-po-zmroku";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.darkRun.title"),
  description: tc("guides.darkRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.darkRun.title"),
    description: tc("guides.darkRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.darkRun.title"),
    description: tc("guides.darkRun.description"),
  },
};

/** Shortest day of the year: the example in the text and in the FAQ. */
export const EXAMPLE_DATE = "2026-12-21";

/** Sunset and day length in Warsaw on `EXAMPLE_DATE`, from the same core module as the daylight calculator. */
export function daylightExample() {
  const day = daylightForDay("warszawa", EXAMPLE_DATE)!;
  return { date: "21 grudnia", sunset: formatClockMinutes(day.sunset), length: formatDayLength(day.dayLengthMin) };
}

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.darkRun.faq.q${n}`),
  a: tc(`guides.darkRun.faq.a${n}`, n === 3 ? daylightExample() : undefined),
}));

const TOOLS = [
  [calcPath("daylight"), "toolDaylight"],
  ["/poradniki/ubior-na-bieganie-zima", "toolOutfit"],
  [calcPath("trainingPaces"), "toolPaces"],
] as const;

type SectionName = "light" | "seen" | "route" | "pace" | "tell" | "sound" | "sources";

function Section({ name, params }: { name: SectionName; params?: Record<string, string | number> }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.darkRun.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.darkRun.${name}Body`, params)}</p>
    </section>
  );
}

export default function DarkRunGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.darkRun.title"),
      description: tc("guides.darkRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.darkRun.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("bieganie-po-zmroku")}
        title={tc("guides.darkRun.name")}
        path={PATH}
        lead={tc("guides.darkRun.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.darkRun.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.darkRun.${key}` as ContentKey) }))}
        related={relatedForGuide("bieganie-po-zmroku")}
        faq={{ title: tc("guides.darkRun.faqTitle"), items: FAQ }}
      >
      <Section name="light" params={daylightExample()} />
      <Section name="seen" />
      <Section name="route" />
      <Section name="pace" />
      <Section name="tell" />
      <Section name="sound" />
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
