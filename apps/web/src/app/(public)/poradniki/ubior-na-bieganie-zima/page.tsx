import type { Metadata } from "next";
import Link from "next/link";
import { OUTFIT_DRESS_OFFSET_C, outfitFor } from "@wydolni/core/outfit";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/ubior-na-bieganie-zima";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("guides.winterOutfit.title"),
  description: tc("guides.winterOutfit.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.winterOutfit.title"),
    description: tc("guides.winterOutfit.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.winterOutfit.title"),
    description: tc("guides.winterOutfit.description"),
    images: [OG_IMAGE],
  },
};

/** Temperatury powietrza w tabeli — po jednej na każdy próg ubioru z `outfitFor`. */
export const TABLE_TEMPS_C = [-20, -12, -6, -1, 3, 8] as const;
/** Przykład z wiatrem. */
export const WIND_EXAMPLE = { tempC: 0, windKmh: 20 } as const;

const fmt = (n: number) => String(n).replace(".", ",").replace("-", "−");
const list = (items: string[]) => items.join(", ");

export function outfitRows() {
  return TABLE_TEMPS_C.map((tempC) => {
    const o = outfitFor({ tempC, windKmh: 0, rain: "none" })!;
    return { tempC, top: list(o.top), bottom: list(o.bottom), headHands: list([...o.head, ...o.hands]) || "—" };
  });
}

export function windExample() {
  const o = outfitFor({ ...WIND_EXAMPLE, rain: "none" })!;
  return { feels: o.feelsLikeC, dress: o.dressForC };
}

/** Przykład do FAQ (0 °C): bez wiatru i z wiatrem 15 km/h — oba z `outfitFor`. */
export const FAQ_WIND_KMH = 15;

export function faqOutfit() {
  const describe = (windKmh: number) => {
    const o = outfitFor({ tempC: 0, windKmh, rain: "none" })!;
    const parts = [...o.top, ...o.bottom, ...o.head, ...o.hands];
    return { feels: o.feelsLikeC, text: list(parts) };
  };
  return { calm: describe(0).text, windy: describe(FAQ_WIND_KMH).text, feels: describe(FAQ_WIND_KMH).feels };
}

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.winterOutfit.faq.q${n}`),
  a: tc(`guides.winterOutfit.faq.a${n}`, n === 1 ? { ...faqOutfit(), feels: fmt(faqOutfit().feels) } : undefined),
}));

const TOOLS = [
  ["/kalkulatory/co-zalozyc-na-bieg", "toolOutfit"],
  ["/kalkulatory/tempo-upal", "toolHeat"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/slownik", "toolGlossary"],
] as const;

type SectionName = "rule" | "wind" | "rain" | "layers" | "sources";

function Section({ name, params }: { name: SectionName; params?: Record<string, string | number> }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.winterOutfit.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.winterOutfit.${name}Body`, params)}</p>
    </section>
  );
}

export default function WinterOutfitGuidePage() {
  const w = windExample();
  const graph = [
    articleJsonLd({
      headline: tc("guides.winterOutfit.title"),
      description: tc("guides.winterOutfit.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.winterOutfit.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.winterOutfit.name")} lead={tc("guides.winterOutfit.lead")} />
      <RelatedContent refs={relatedForGuide("ubior-na-bieganie-zima")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.winterOutfit.disclaimer")}</GuideNote>
      <Section name="rule" params={{ offset: OUTFIT_DRESS_OFFSET_C }} />
      <Section
        name="wind"
        params={{ temp: WIND_EXAMPLE.tempC, wind: WIND_EXAMPLE.windKmh, feels: fmt(w.feels), dress: fmt(w.dress) }}
      />
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.winterOutfit.tableTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.winterOutfit.tableBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.winterOutfit.tableCaption")}
          columns={[
            { label: tc("guides.winterOutfit.colTemp") },
            { label: tc("guides.winterOutfit.colTop") },
            { label: tc("guides.winterOutfit.colBottom") },
            { label: tc("guides.winterOutfit.colHeadHands") },
          ]}
          rows={outfitRows().map((r) => [tc("guides.winterOutfit.tempC", { t: fmt(r.tempC) }), r.top, r.bottom, r.headHands])}
        />
      </Card>
      <Section name="rain" />
      <Section name="layers" />
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.winterOutfit.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.winterOutfit.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.winterOutfit.faqTitle")}</h2>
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
