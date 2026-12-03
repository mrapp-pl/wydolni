import type { Metadata } from "next";
import Link from "next/link";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/gdzie-biegac-nawierzchnie";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["asphalt", "trail", "track", "treadmill", "choose"] as const;

export const metadata: Metadata = {
  title: tc("guides.surfaces.title"),
  description: tc("guides.surfaces.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.surfaces.title"),
    description: tc("guides.surfaces.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.surfaces.title"),
    description: tc("guides.surfaces.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.surfaces.faq.q${n}`),
  a: tc(`guides.surfaces.faq.a${n}`),
}));


const ROWS = ["asphalt", "trail", "track", "treadmill"] as const;
const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("treadmill"), "toolTreadmill"],
  [calcPath("trackLaps"), "toolTrack"],
  ["/poradniki/bieganie-na-bieznii", "toolTreadmillGuide"],
  ["/poradniki/bieznia-lekkoatletyczna", "toolTrackGuide"],
  ["/poradniki/trasa-biegu-gorskiego", "toolTrailGuide"],
  ["/poradniki/jak-zmierzyc-trase-biegowa", "toolMeasure"],
  ["/bieganie", "toolCities"],
];

export default function SurfacesGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.surfaces.title"),
      description: tc("guides.surfaces.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.surfaces.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.surfaces.name")} lead={tc("guides.surfaces.lead")} />
      <RelatedContent refs={relatedForGuide("gdzie-biegac-nawierzchnie")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.surfaces.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.surfaces.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.surfaces.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.surfaces.tableTitle")}</h2>
        <ScrollRegion label={tc("guides.surfaces.tableTitle")} className="mt-2">
        <table className="w-full min-w-[32rem] text-left text-md text-ink">
          <caption className="sr-only">{tc("guides.surfaces.tableTitle")}</caption>
          <thead>
            <tr>
              {(["colSurface", "colPace", "colPlanning"] as const).map((c) => (
                <th key={c} scope="col" className="border-b border-line py-2 pr-3 font-semibold">{tc(`guides.surfaces.${c}` as ContentKey)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r}>
                <th scope="row" className="border-b border-line py-2 pr-3 font-semibold">{tc(`guides.surfaces.row.${r}.name` as ContentKey)}</th>
                <td className="border-b border-line py-2 pr-3">{tc(`guides.surfaces.row.${r}.pace` as ContentKey)}</td>
                <td className="border-b border-line py-2 pr-3">{tc(`guides.surfaces.row.${r}.planning` as ContentKey)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </ScrollRegion>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.surfaces.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.surfaces.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.surfaces.faqTitle")}</h2>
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
