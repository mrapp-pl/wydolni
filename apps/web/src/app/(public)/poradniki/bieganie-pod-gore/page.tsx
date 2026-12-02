import type { Metadata } from "next";
import Link from "next/link";
import { slopePaceTable } from "@wydolni/core/treadmill";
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

const PATH = "/poradniki/bieganie-pod-gore";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Flat pace (s/km) the table is built from: 6:00 min/km. */
const FLAT_PACE_S = 360;

export const metadata: Metadata = {
  title: tc("guides.hillRun.title"),
  description: tc("guides.hillRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.hillRun.title"),
    description: tc("guides.hillRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.hillRun.title"),
    description: tc("guides.hillRun.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.hillRun.faq.q${n}`),
  a: tc(`guides.hillRun.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("slopePace"), "toolSlope"],
  ["/narzedzia/tempo-na-trasie", "toolRoute"],
  [calcPath("kmEffort"), "toolKmEffort"],
  ["/poradniki/trasa-biegu-gorskiego", "toolTrail"],
] as const;

type SectionName = "why" | "example" | "route" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.hillRun.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.hillRun.${name}Body`)}</p>
    </section>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

export default function HillRunGuidePage() {
  const rows = slopePaceTable(FLAT_PACE_S);
  const caption = tc("guides.hillRun.tableCaption");
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.hillRun.title"),
      description: tc("guides.hillRun.description"),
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
      { name: tc("guides.hillRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.hillRun.name")} lead={tc("guides.hillRun.lead")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.hillRun.disclaimer")}</GuideNote>
      <Section name="why" />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.hillRun.tableTitle")}</h2>
        <Card>
          <ScrollRegion label={caption}>
            <table className="w-full text-md">
              <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.hillRun.colGrade")}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.hillRun.colPace")}</th>
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.hillRun.colDelta")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.gradePercent} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">
                      {tc("guides.hillRun.colGradeValue", { grade: signed(r.gradePercent) })}
                    </th>
                    <td className="py-2 pr-3 tabular-nums text-ink">{formatPace(r.paceSecPerKm)}</td>
                    <td className="py-2 pr-3 tabular-nums text-ink">{signed(r.deltaSecPerKm)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </Card>
        <p className="max-w-prose text-xs text-muted">{tc("guides.hillRun.tableNote")}</p>
      </section>
      <Section name="example" />
      <Section name="route" />
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.hillRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.hillRun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <RelatedContent refs={relatedForGuide("bieganie-pod-gore")} />
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.hillRun.faqTitle")}</h2>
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
