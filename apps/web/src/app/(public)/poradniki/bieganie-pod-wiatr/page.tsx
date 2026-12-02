import type { Metadata } from "next";
import Link from "next/link";
import { windPaceTable, WIND_TABLE_PACES_S } from "@wydolni/core/wind-pace";
import { formatPace } from "@wydolni/core/time";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { RelatedContent } from "@/components/site/RelatedContent";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/bieganie-pod-wiatr";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.windRun.title"),
  description: tc("guides.windRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.windRun.title"),
    description: tc("guides.windRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.windRun.title"),
    description: tc("guides.windRun.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.windRun.faq.q${n}`),
  a: tc(`guides.windRun.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("wind"), "toolWind"],
  [calcPath("heat"), "toolHeat"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/slownik", "toolGlossary"],
] as const;

type SectionName = "why" | "route" | "rain" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.windRun.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.windRun.${name}Body`)}</p>
    </section>
  );
}

export default function WindRunGuidePage() {
  const rows = windPaceTable();
  const caption = tc("guides.windRun.tableCaption");
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.windRun.title"),
      description: tc("guides.windRun.description"),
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
      { name: tc("guides.windRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.windRun.name")} lead={tc("guides.windRun.lead")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.windRun.disclaimer")}</GuideNote>
      <Section name="why" />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.windRun.tableTitle")}</h2>
        <Card>
          <ScrollRegion label={caption}>
            <table className="w-full text-md">
              <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.windRun.colWind")}</th>
                  {WIND_TABLE_PACES_S.flatMap((pace) => [
                    <th key={`h${pace}`} scope="col" className="py-2 pr-3 font-medium">{tc("guides.windRun.colHead", { pace: formatPace(pace) })}</th>,
                    <th key={`t${pace}`} scope="col" className="py-2 pr-3 font-medium">{tc("guides.windRun.colTail", { pace: formatPace(pace) })}</th>,
                  ])}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.windMs} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{tc("guides.windRun.colWindValue", { ms: r.windMs })}</th>
                    {r.cells.flatMap((c, i) => [
                      <td key={`h${i}`} className="py-2 pr-3 tabular-nums text-ink">{c.head}</td>,
                      <td key={`t${i}`} className="py-2 pr-3 tabular-nums text-ink">{c.tail}</td>,
                    ])}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </Card>
        <p className="max-w-prose text-xs text-muted">{tc("guides.windRun.tableNote")}</p>
      </section>
      <Section name="route" />
      <Section name="rain" />
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.windRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.windRun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <RelatedContent refs={relatedForGuide("bieganie-pod-wiatr")} />
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.windRun.faqTitle")}</h2>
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
