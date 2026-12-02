import type { Metadata } from "next";
import Link from "next/link";
import { TAPER_LENGTH_GUIDE, taperPlan } from "@wydolni/core/taper";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/tapering-przed-maratonem";

/** Daty (RRRR-MM-DD) z historii gita — do JSON-LD i OG; MODIFIED aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("guides.tapering.title"),
  description: tc("guides.tapering.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.tapering.title"),
    description: tc("guides.tapering.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.tapering.faq.q${n}`),
  a: tc(`guides.tapering.faq.a${n}`),
}));

const DISTANCE_LABEL = { "10k": "distance10k", half: "distanceHalf", marathon: "distanceMarathon" } as const;
const EXAMPLE_PEAKS = [40, 60, 80] as const;

export default function TaperingGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.tapering.title"),
      description: tc("guides.tapering.description"),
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
      { name: tc("guides.tapering.name"), path: PATH },
    ]),
  ];
  const text = (key: string) => (
    <p className="text-md text-ink">{tc(`guides.tapering.${key}` as "guides.tapering.whatBody")}</p>
  );
  const heading = (key: string) => (
    <h2 className="text-lg font-semibold text-ink">{tc(`guides.tapering.${key}` as "guides.tapering.whatTitle")}</h2>
  );

  return (
    <>
      <PageHeader title={tc("guides.tapering.name")} lead={tc("guides.tapering.lead")} />
      <RelatedContent refs={relatedForGuide("tapering-przed-maratonem")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.tapering.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        {heading("whatTitle")}
        {text("whatBody")}
        {text("whatStays")}
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        {heading("lengthTitle")}
        {text("lengthBody")}
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.tapering.lengthCaption")}
          columns={[{ label: tc("guides.tapering.colDistance") }, { label: tc("guides.tapering.colLength"), numeric: true }]}
          rows={TAPER_LENGTH_GUIDE.map((g) => [
            tc(`guides.tapering.${DISTANCE_LABEL[g.id]}`),
            tc("guides.tapering.days", { min: g.minDays, max: g.maxDays }),
          ])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        {heading("amountTitle")}
        {text("amountBody")}
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.tapering.exampleCaption")}
          columns={[
            { label: tc("guides.tapering.colPeak"), numeric: true },
            { label: tc("guides.tapering.colWeek", { n: 2 }), numeric: true },
            { label: tc("guides.tapering.colWeek", { n: 1 }), numeric: true },
            { label: tc("guides.tapering.colRaceWeek"), numeric: true },
          ]}
          rows={EXAMPLE_PEAKS.map((peak) => [
            tc("guides.tapering.km", { n: peak }),
            ...taperPlan(peak, 3, "B").weeks.map((w) => tc("guides.tapering.km", { n: w.km })),
          ])}
        />
        <p className="mt-2 text-md text-muted">{tc("guides.tapering.exampleNote")}</p>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        {heading("mistakesTitle")}
        <ul className="list-disc pl-5 text-md text-ink">
          {([1, 2, 3] as const).map((n) => (
            <li key={n}>{tc(`guides.tapering.mistakes.m${n}`)}</li>
          ))}
        </ul>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        {heading("sourcesTitle")}
        {text("sourcesBody")}
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.tapering.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {(
            [
              ["/kalkulatory/taper-przed-startem", "toolTaper"],
              ["/kalkulatory/prognoza-wyniku", "toolPredict"],
              ["/kalkulatory/prognoza-maratonu", "toolMarathon"],
              ["/poradniki/regeneracja-po-zawodach", "toolRecovery"],
            ] as const
          ).map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.tapering.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        {heading("faqTitle")}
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
