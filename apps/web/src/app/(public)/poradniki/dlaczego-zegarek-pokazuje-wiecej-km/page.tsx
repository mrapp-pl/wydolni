import type { Metadata } from "next";
import Link from "next/link";
import { watchDistanceTable, watchOvershootPct, watchPace, WATCH_TABLE_OVERSHOOT_PCT } from "@wydolni/core/watch-pace";
import { formatDecimal } from "@wydolni/core/calculators";
import { formatPace } from "@wydolni/core/time";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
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

const PATH = "/poradniki/dlaczego-zegarek-pokazuje-wiecej-km";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Worked example: marathon, watch showed 42.6 km, goal 4:00:00. Every number below comes from `watch-pace` in core. */
const EXAMPLE = { officialKm: 42.195, watchKm: 42.6, goalSeconds: 4 * 3600 } as const;

export const metadata: Metadata = {
  title: tc("guides.watchDistance.title"),
  description: tc("guides.watchDistance.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.watchDistance.title"),
    description: tc("guides.watchDistance.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.watchDistance.title"),
    description: tc("guides.watchDistance.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.watchDistance.faq.q${n}`),
  a: tc(`guides.watchDistance.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("watchPace"), "toolWatch"],
  ["/poradniki/jak-czytac-wyniki-zawodow", "toolResults"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/slownik", "toolGlossary"],
] as const;

type SectionName = "why" | "gps" | "use" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.watchDistance.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.watchDistance.${name}Body`)}</p>
    </section>
  );
}

export default function WatchDistanceGuidePage() {
  const rows = watchDistanceTable();
  const caption = tc("guides.watchDistance.tableCaption");
  const pct = watchOvershootPct(EXAMPLE.officialKm, EXAMPLE.watchKm);
  const result = pct === null ? null : watchPace(EXAMPLE.officialKm, EXAMPLE.goalSeconds, pct);
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.watchDistance.title"),
      description: tc("guides.watchDistance.description"),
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
      { name: tc("guides.watchDistance.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.watchDistance.name")} lead={tc("guides.watchDistance.lead")} />
      <RelatedContent refs={relatedForGuide("dlaczego-zegarek-pokazuje-wiecej-km")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.watchDistance.disclaimer")}</GuideNote>
      <Section name="why" />
      <Section name="gps" />
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.watchDistance.tableTitle")}</h2>
        <Card>
          <ScrollRegion label={caption}>
            <table className="w-full text-md">
              <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
              <thead>
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.watchDistance.colOfficial")}</th>
                  {WATCH_TABLE_OVERSHOOT_PCT.map((p) => (
                    <th key={p} scope="col" className="py-2 pr-3 font-medium">{tc("guides.watchDistance.colOvershoot", { pct: formatDecimal(p, 1) })}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.officialKm} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{formatDecimal(r.officialKm, r.officialKm % 1 === 0 ? 0 : 3)} km</th>
                    {r.watchKm.map((km, i) => (
                      <td key={WATCH_TABLE_OVERSHOOT_PCT[i]} className="py-2 pr-3 tabular-nums text-ink">{formatDecimal(km, 2)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </Card>
        <p className="max-w-prose text-xs text-muted">{tc("guides.watchDistance.tableNote")}</p>
      </section>
      {pct !== null && result !== null ? (
        <section className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc("guides.watchDistance.exampleTitle")}</h2>
          <p className="text-md text-ink">
            {tc("guides.watchDistance.exampleBody", {
              watch: formatDecimal(EXAMPLE.watchKm, 1),
              official: formatDecimal(EXAMPLE.officialKm, 3),
              pct: formatDecimal(pct, 1),
              officialPace: formatPace(result.officialPaceSPerKm),
              watchPace: formatPace(result.watchPaceSPerKm),
            })}
          </p>
        </section>
      ) : null}
      <Section name="use" />
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.watchDistance.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.watchDistance.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.watchDistance.faqTitle")}</h2>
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
