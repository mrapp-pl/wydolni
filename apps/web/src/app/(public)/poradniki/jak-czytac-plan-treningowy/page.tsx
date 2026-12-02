import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG, UNIT_CATEGORIES, type UnitCategory } from "@wydolni/core/catalog";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/jak-czytac-plan-treningowy";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.readPlan.title"),
  description: tc("guides.readPlan.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.readPlan.title"),
    description: tc("guides.readPlan.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.readPlan.title"),
    description: tc("guides.readPlan.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.readPlan.faq.q${n}`),
  a: tc(`guides.readPlan.faq.a${n}`),
}));

const TOOLS = [
  ["/plany", "toolPlans"],
  [calcPath("trainingPaces"), "toolPaces"],
  ["/poradniki/interwaly-biegowe", "toolIntervals"],
  ["/poradniki/ile-tygodni-przygotowan", "toolWeeks"],
  ["/narzedzia/czasy-odcinkow", "toolSegments"],
  ["/slownik/rozbieganie", "toolGlossary"],
  ["/slownik/tempo-progowe", "toolThreshold"],
  ["/slownik/dlugie-wybieganie", "toolLong"],
  ["/slownik/taper", "toolTaper"],
] as const;

const GROUPS: readonly UnitCategory[] = ["E", "P", "V", "S", "K", "D", "G"];

/** One row per group: the first catalog unit of the group is the example, its pace zones come from core. */
export function groupRows() {
  return GROUPS.map((id) => {
    const unit = CATALOG.find((u) => u.category === id)!;
    return { id, name: UNIT_CATEGORIES[id].name, example: `${unit.code}: ${unit.name}`, zones: unit.paceZones.join(", ") };
  });
}

export default function ReadPlanGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.readPlan.title"),
      description: tc("guides.readPlan.description"),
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
      { name: tc("guides.readPlan.name"), path: PATH },
    ]),
  ];
  const caption = tc("guides.readPlan.tableCaption");

  return (
    <>
      <PageHeader title={tc("guides.readPlan.name")} lead={tc("guides.readPlan.lead")} />
      <RelatedContent refs={relatedForGuide("jak-czytac-plan-treningowy")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.readPlan.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPlan.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.readPlan.whatBody")}</p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.readPlan.tableTitle")}</h2>
      <Card>
        <ScrollRegion label={caption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.readPlan.colGroup")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.readPlan.colMeaning")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.readPlan.colZone")}</th>
                <th scope="col" className="py-2 font-medium">{tc("guides.readPlan.colExample")}</th>
              </tr>
            </thead>
            <tbody>
              {groupRows().map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0 align-top">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{r.id}: {r.name}</th>
                  <td className="py-2 pr-3 text-ink">{tc(`guides.readPlan.group.${r.id}`)}</td>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.zones || tc("guides.readPlan.zoneNone")}</td>
                  <td className="py-2 text-ink">{r.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPlan.lineTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.readPlan.lineBody")}</p>
        <p className="text-md text-ink">{tc("guides.readPlan.lineBody2")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPlan.weekTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.readPlan.weekBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPlan.phasesTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["p1", "p2", "p3", "p4"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.readPlan.phases.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPlan.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.readPlan.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.readPlan.faqTitle")}</h2>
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
