import type { Metadata } from "next";
import Link from "next/link";
import { formatDecimal } from "@wydolni/core/calculators";
import { shoeCostTable, SHOE_COST_TABLE_LIFETIMES_KM } from "@wydolni/core/shoe-cost";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/koszt-butow-na-kilometr";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.shoeCostGuide.title"),
  description: tc("guides.shoeCostGuide.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.shoeCostGuide.title"),
    description: tc("guides.shoeCostGuide.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.shoeCostGuide.title"),
    description: tc("guides.shoeCostGuide.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.shoeCostGuide.faq.q${n}`),
  a: tc(`guides.shoeCostGuide.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("shoeCost"), "toolCost"],
  [calcPath("shoeMileage"), "toolMileage"],
  [calcPath("raceBudget"), "toolBudget"],
  ["/poradniki/jak-wybrac-buty-biegowe", "toolShoes"],
] as const;

type SectionName = "why" | "limits" | "track" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.shoeCostGuide.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.shoeCostGuide.${name}Body`)}</p>
    </section>
  );
}

export default function ShoeCostGuidePage() {
  const rows = shoeCostTable();
  const caption = tc("guides.shoeCostGuide.tableCaption");
  const graph = [
    articleJsonLd({
      headline: tc("guides.shoeCostGuide.title"),
      description: tc("guides.shoeCostGuide.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.hub.name"), path: "/poradniki" },
      { name: tc("guides.shoeCostGuide.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.shoeCostGuide.name")} lead={tc("guides.shoeCostGuide.lead")} />
      <RelatedContent refs={relatedForGuide("koszt-butow-na-kilometr")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.shoeCostGuide.disclaimer")}</GuideNote>
      <Section name="why" />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.shoeCostGuide.tableTitle")}</h2>
        <Card>
          <ScrollRegion label={caption}>
            <table className="w-full text-md">
              <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.shoeCostGuide.colPrice")}</th>
                  {SHOE_COST_TABLE_LIFETIMES_KM.map((km) => (
                    <th key={km} scope="col" className="py-2 pr-3 font-medium">{tc("guides.shoeCostGuide.colLife", { km })}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.priceZl} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">
                      {tc("guides.shoeCostGuide.colPriceValue", { price: r.priceZl })}
                    </th>
                    {r.zlPerKm.map((v, k) => (
                      <td key={k} className="py-2 pr-3 tabular-nums text-ink">{formatDecimal(v, 2)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </Card>
        <p className="max-w-prose text-xs text-muted">{tc("guides.shoeCostGuide.tableNote")}</p>
      </section>
      <Section name="limits" />
      <Section name="track" />
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.shoeCostGuide.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.shoeCostGuide.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.shoeCostGuide.faqTitle")}</h2>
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
