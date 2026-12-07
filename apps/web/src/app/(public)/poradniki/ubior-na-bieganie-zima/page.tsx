import type { Metadata } from "next";
import { OUTFIT_DRESS_OFFSET_C, outfitFor } from "@wydolni/core/outfit";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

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
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.winterOutfit.title"),
    description: tc("guides.winterOutfit.description"),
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
      <SectionTitle size="lg">{tc(`guides.winterOutfit.${name}Title`)}</SectionTitle>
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
    breadcrumbJsonLd(articleCrumbs(tc("guides.winterOutfit.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("ubior-na-bieganie-zima")}
        title={tc("guides.winterOutfit.name")}
        path={PATH}
        lead={tc("guides.winterOutfit.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.winterOutfit.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.winterOutfit.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.winterOutfit.faqTitle"), items: FAQ }}
      >
      <Section name="rule" params={{ offset: OUTFIT_DRESS_OFFSET_C }} />
      <Section
        name="wind"
        params={{ temp: WIND_EXAMPLE.tempC, wind: WIND_EXAMPLE.windKmh, feels: fmt(w.feels), dress: fmt(w.dress) }}
      />
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{tc("guides.winterOutfit.tableTitle")}</SectionTitle>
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
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
