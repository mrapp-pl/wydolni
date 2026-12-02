import type { Metadata } from "next";
import Link from "next/link";
import { PLAN_PAGES, PUBLISHED_PLAN_SLUGS } from "@wydolni/core/plan-page";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { PlanStartLoader } from "@/components/calc/PlanStartLoader";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { RelatedContent } from "@/components/site/RelatedContent";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/ile-tygodni-przygotowan";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

const ROW_LABEL = { "5-km": "distance5k", "10-km": "distance10k", polmaraton: "distanceHm", maraton: "distanceMarathon" } as const;

export const metadata: Metadata = {
  title: tc("guides.planWeeks.title"),
  description: tc("guides.planWeeks.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.planWeeks.title"),
    description: tc("guides.planWeeks.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.planWeeks.title"),
    description: tc("guides.planWeeks.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.planWeeks.faq.q${n}`),
  a: tc(`guides.planWeeks.faq.a${n}`),
}));

const TOOLS = [
  ["/plan-na-cel", "toolPlanGoal"],
  ["/plany", "toolPlans"],
  ["/starty", "toolStarty"],
  [calcPath("taper"), "toolTaper"],
] as const;

type SectionName = "caveat" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.planWeeks.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.planWeeks.${name}Body`)}</p>
    </section>
  );
}

export default function PlanWeeksGuidePage() {
  const rows = PLAN_PAGES.filter((p) => PUBLISHED_PLAN_SLUGS.includes(p.slug) && p.slug in ROW_LABEL);
  const caption = tc("guides.planWeeks.tableCaption");
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.planWeeks.title"),
      description: tc("guides.planWeeks.description"),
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
      { name: tc("guides.planWeeks.name"), path: PATH },
    ]),
  ];

  return (
    <div className="print-content flex flex-col gap-6">
      <PageHeader title={tc("guides.planWeeks.name")} lead={tc("guides.planWeeks.lead")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.planWeeks.disclaimer")}</GuideNote>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.planWeeks.tableTitle")}</h2>
        <Card>
          <ScrollRegion label={caption}>
            <table className="w-full text-md">
              <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.planWeeks.colDistance")}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.planWeeks.colWeeks")}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.planWeeks.colBase")}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.planWeeks.colDays")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.slug} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">
                      <Link href={`/plany/${p.slug}`} className="inline-flex min-h-11 items-center text-accent underline">
                        {tc(`guides.planWeeks.${ROW_LABEL[p.slug as keyof typeof ROW_LABEL]}`)}
                      </Link>
                    </th>
                    <td className="py-2 pr-3 tabular-nums text-ink">{p.weeks}</td>
                    <td className="py-2 pr-3 tabular-nums text-ink">{p.baseWeeklyKm}</td>
                    <td className="py-2 pr-3 tabular-nums text-ink">{p.daysPerWeek}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </Card>
        <p className="max-w-prose text-xs text-muted">{tc("guides.planWeeks.tableNote")}</p>
      </section>
      <Section name="caveat" />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.planWeeks.toolTitle")}</h2>
        <Card>
          <PlanStartLoader
            showLabel={tc("guides.planWeeks.showTool")}
            plans={rows.map((p) => ({ slug: p.slug, weeks: p.weeks }))}
            labels={{
              raceDate: tc("guides.planWeeks.raceDate"),
              raceDateHint: tc("guides.planWeeks.raceDateHint"),
              dateError: tc("guides.planWeeks.dateError"),
              resultLine: tc("guides.planWeeks.resultLine", { weeks: "{weeks}", date: "{date}" }),
              fits: tc("guides.planWeeks.fits"),
              tooLate: tc("guides.planWeeks.tooLate"),
              names: Object.fromEntries(Object.entries(ROW_LABEL).map(([slug, key]) => [slug, tc(`guides.planWeeks.${key}`)])),
            }}
          />
        </Card>
      </section>
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.planWeeks.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.planWeeks.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <RelatedContent refs={relatedForGuide("ile-tygodni-przygotowan")} />
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.planWeeks.faqTitle")}</h2>
        {FAQ.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
