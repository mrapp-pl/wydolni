import type { Metadata } from "next";
import Link from "next/link";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { heatPaceAdjust } from "@wydolni/core/heat-pace";
import { formatPace } from "@wydolni/core/time";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/bieganie-w-upale";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.heatRunning.title"),
  description: tc("guides.heatRunning.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.heatRunning.title"),
    description: tc("guides.heatRunning.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.heatRunning.title"),
    description: tc("guides.heatRunning.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.heatRunning.faq.q${n}`),
  a: tc(`guides.heatRunning.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("heat"), "toolHeat"],
  [calcPath("outfit"), "toolOutfit"],
  [calcPath("daylight"), "toolDaylight"],
  [calcPath("wind"), "toolWind"],
  ["/tempo/10-km-50-min", "tool10"],
  ["/tempo/polmaraton-1-45", "toolHalf"],
  ["/narzedzia/poranek-startu", "toolMorning"],
] as const;

/** Base paces (s/km) and weather rows (°C, % humidity) of the examples. */
export const BASE_PACES_S = [300, 360] as const;
export const CONDITIONS = [
  { tempC: 15, humidityPct: 50 },
  { tempC: 20, humidityPct: 60 },
  { tempC: 25, humidityPct: 60 },
  { tempC: 30, humidityPct: 60 },
  { tempC: 30, humidityPct: 80 },
] as const;

export function heatRows(baseSeconds: number) {
  return CONDITIONS.map((c) => {
    const r = heatPaceAdjust(baseSeconds, c.tempC, c.humidityPct);
    return { ...c, dew: r ? `${r.dewPointC.toFixed(1).replace(".", ",")} °C` : "", slow: r && r.slowdownPct > 0 ? `${String(r.slowdownPct).replace(".", ",")}%` : null, adjusted: r ? formatPace(r.adjustedPaceSPerKm) : "" };
  });
}

export default function HeatRunningGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.heatRunning.title"),
      description: tc("guides.heatRunning.description"),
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
      { name: tc("guides.heatRunning.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.heatRunning.name")} lead={tc("guides.heatRunning.lead")} />
      <RelatedContent refs={relatedForGuide("bieganie-w-upale")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.heatRunning.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.heatRunning.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.heatRunning.whatBody")}</p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.heatRunning.tableTitle")}</h2>
      {BASE_PACES_S.map((base) => {
        const caption = tc("guides.heatRunning.tableCaption", { base: formatPace(base) });
        return (
          <Card key={base}>
            <ScrollRegion label={caption}>
              <table className="w-full text-md">
                <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
                <thead>
                  <tr className="border-b border-line text-left text-sm text-muted">
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.heatRunning.colConditions")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.heatRunning.colDew")}</th>
                    <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.heatRunning.colSlow")}</th>
                    <th scope="col" className="py-2 font-medium">{tc("guides.heatRunning.colAdjusted")}</th>
                  </tr>
                </thead>
                <tbody>
                  {heatRows(base).map((r) => (
                    <tr key={`${r.tempC}-${r.humidityPct}`} className="border-b border-line last:border-0">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{tc("guides.heatRunning.conditions", { temp: r.tempC, humidity: r.humidityPct })}</th>
                      <td className="py-2 pr-3 tabular-nums text-ink">{r.dew}</td>
                      <td className="py-2 pr-3 tabular-nums text-ink">{r.slow ?? tc("guides.heatRunning.none")}</td>
                      <td className="py-2 tabular-nums text-ink">{r.adjusted}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </Card>
        );
      })}
      <p className="max-w-prose text-sm text-muted">{tc("guides.heatRunning.tableNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.heatRunning.readTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.heatRunning.readBody")}</p>
        <p className="text-md text-ink">{tc("guides.heatRunning.readBody2")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.heatRunning.planTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["p1", "p2", "p3", "p4", "p5"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.heatRunning.plan.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.heatRunning.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.heatRunning.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.heatRunning.faqTitle")}</h2>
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
