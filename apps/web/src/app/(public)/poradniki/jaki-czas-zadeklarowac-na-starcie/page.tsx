import type { Metadata } from "next";
import Link from "next/link";
import { netGunTime } from "@wydolni/core/calculators";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { predictRace } from "@wydolni/core/predict";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/jaki-czas-zadeklarowac-na-starcie";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Przykłady (wymyślone liczby): niedawny wynik → nowy dystans oraz półmaraton z różnym opóźnieniem startu. */
export const PREDICT_EXAMPLES = [
  { fromKey: "5k", toKey: "10k", fromSeconds: 27 * 60 },
  { fromKey: "10k", toKey: "hm", fromSeconds: 55 * 60 },
  { fromKey: "hm", toKey: "marathon", fromSeconds: 115 * 60 },
] as const;
export const NET_EXAMPLE = { grossSeconds: 115 * 60, delays: [20, 45, 90] } as const;
const DISTANCE_LABEL = { "5k": "5 km", "10k": "10 km", hm: "półmaraton", marathon: "maraton" } as const;

/** Wiersze tabeli prognoz — czasy liczy `predictRace` z @wydolni/core. */
export function predictRows(): { from: string; to: string; fast: string; slow: string }[] {
  return PREDICT_EXAMPLES.flatMap((e) => {
    const r = predictRace(e.fromSeconds, DISTANCE_KM[e.fromKey], DISTANCE_KM[e.toKey]);
    if (!r) return [];
    return [{
      from: tc("guides.declaredTime.fromLabel", { distance: DISTANCE_LABEL[e.fromKey], time: formatDuration(e.fromSeconds) }),
      to: DISTANCE_LABEL[e.toKey],
      fast: formatDuration(r.range.fast),
      slow: formatDuration(r.range.slow),
    }];
  });
}

/** Wiersze tabeli netto/brutto — `netGunTime` z @wydolni/core. */
export function netRows(): { delay: string; net: string; pace: string }[] {
  return NET_EXAMPLE.delays.flatMap((delay) => {
    const n = netGunTime(NET_EXAMPLE.grossSeconds, delay, DISTANCE_KM.hm);
    return n && n.paceSecPerKm !== null ? [{ delay: formatDuration(delay), net: formatDuration(n.netSeconds), pace: formatPace(n.paceSecPerKm) }] : [];
  });
}

export const metadata: Metadata = {
  title: tc("guides.declaredTime.title"),
  description: tc("guides.declaredTime.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.declaredTime.title"),
    description: tc("guides.declaredTime.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.declaredTime.title"),
    description: tc("guides.declaredTime.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.declaredTime.faq.q${n}`),
  a: tc(`guides.declaredTime.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("predict"), "toolPredict"],
  [calcPath("netTime"), "toolNet"],
  [calcPath("pbGap"), "toolPb"],
  ["/slownik/fala-startowa", "toolWave"],
  ["/slownik/czas-netto-i-brutto", "toolGlossaryNet"],
] as const;

export default function DeclaredTimeGuidePage() {
  const netCaption = tc("guides.declaredTime.netCaption", { gross: formatDuration(NET_EXAMPLE.grossSeconds) });
  const predictCaption = tc("guides.declaredTime.predictCaption");
  const graph = [
    articleJsonLd({
      headline: tc("guides.declaredTime.title"),
      description: tc("guides.declaredTime.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.declaredTime.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.declaredTime.name")} lead={tc("guides.declaredTime.lead")} />
      <RelatedContent refs={relatedForGuide("jaki-czas-zadeklarowac-na-starcie")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.declaredTime.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.declaredTime.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.declaredTime.whatBody")}</p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.declaredTime.predictTitle")}</h2>
      <Card>
        <ScrollRegion label={predictCaption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{predictCaption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.declaredTime.colFrom")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.declaredTime.colTo")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.declaredTime.colFast")}</th>
                <th scope="col" className="py-2 font-medium">{tc("guides.declaredTime.colSlow")}</th>
              </tr>
            </thead>
            <tbody>
              {predictRows().map((r) => (
                <tr key={r.from} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{r.from}</th>
                  <td className="py-2 pr-3 text-ink">{r.to}</td>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.fast}</td>
                  <td className="py-2 tabular-nums text-ink">{r.slow}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <p className="max-w-prose text-sm text-muted">{tc("guides.declaredTime.predictNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.declaredTime.netTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.declaredTime.netBody")}</p>
      </section>
      <Card>
        <ScrollRegion label={netCaption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{netCaption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.declaredTime.colDelay")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.declaredTime.colNet")}</th>
                <th scope="col" className="py-2 font-medium">{tc("guides.declaredTime.colPace")}</th>
              </tr>
            </thead>
            <tbody>
              {netRows().map((r) => (
                <tr key={r.delay} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{r.delay}</th>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.net}</td>
                  <td className="py-2 tabular-nums text-ink">{r.pace}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.declaredTime.thinkTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["t1", "t2", "t3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.declaredTime.think.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.declaredTime.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.declaredTime.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.declaredTime.faqTitle")}</h2>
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
