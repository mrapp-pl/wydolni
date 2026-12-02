import type { Metadata } from "next";
import Link from "next/link";
import { daylightForDay, formatClockMinutes, formatDayLength } from "@wydolni/core/daylight";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { RelatedContent } from "@/components/site/RelatedContent";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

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
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.darkRun.title"),
    description: tc("guides.darkRun.description"),
    images: [OG_IMAGE],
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
    {
      "@type": "Article",
      headline: tc("guides.darkRun.title"),
      description: tc("guides.darkRun.description"),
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
      { name: tc("guides.hub.name"), path: "/poradniki" },
      { name: tc("guides.darkRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.darkRun.name")} lead={tc("guides.darkRun.lead")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.darkRun.disclaimer")}</GuideNote>
      <Section name="light" params={daylightExample()} />
      <Section name="seen" />
      <Section name="route" />
      <Section name="pace" />
      <Section name="tell" />
      <Section name="sound" />
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.darkRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.darkRun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <RelatedContent refs={relatedForGuide("bieganie-po-zmroku")} />
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.darkRun.faqTitle")}</h2>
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
