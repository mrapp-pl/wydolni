import type { Metadata } from "next";
import Link from "next/link";
import { netGunTime } from "@wydolni/core/calculators";
import { splitBalance } from "@wydolni/core/split-balance";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/jak-czytac-wyniki-zawodow";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.raceResults.title"),
  description: tc("guides.raceResults.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.raceResults.title"),
    description: tc("guides.raceResults.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.raceResults.title"),
    description: tc("guides.raceResults.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.raceResults.faq.q${n}`),
  a: tc(`guides.raceResults.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/czas-netto-brutto", "toolNet"],
  ["/kalkulatory/pierwsza-i-druga-polowa", "toolSplit"],
  ["/kalkulatory/ile-do-zyciowki", "toolPb"],
  ["/tabela-tempa/10-km", "toolPace"],
  ["/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", "toolWatch"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["gun", "place", "splits"] as const;

/** Przykład biegu na 10 km (wymyślone liczby): brutto, opóźnienie startu, międzyczas na 5 km. */
export const EXAMPLE = { distanceKm: 10, grossSeconds: 55 * 60, startDelaySeconds: 50, halfSeconds: 27 * 60 + 40 } as const;

/** Wiersze tabeli przykładu — wszystkie czasy i tempa liczone helperami z @wydolni/core. */
export function exampleRows(): string[][] {
  const { distanceKm, grossSeconds, startDelaySeconds, halfSeconds } = EXAMPLE;
  const net = netGunTime(grossSeconds, startDelaySeconds, distanceKm);
  if (net === null || net.paceSecPerKm === null) return [];
  const second = net.netSeconds - halfSeconds;
  const balance = splitBalance(distanceKm, halfSeconds, second);
  if (balance === null) return [];
  const diff = Math.abs(Math.round(balance.differenceSeconds));
  const sign = balance.differenceSeconds < 0 ? "−" : "+";
  return [
    [tc("guides.raceResults.rowGross"), formatDuration(grossSeconds)],
    [tc("guides.raceResults.rowDelay"), formatDuration(startDelaySeconds)],
    [tc("guides.raceResults.rowNet"), formatDuration(net.netSeconds)],
    [tc("guides.raceResults.rowPace"), formatPace(net.paceSecPerKm)],
    [tc("guides.raceResults.rowFirst"), formatDuration(halfSeconds)],
    [tc("guides.raceResults.rowSecond"), formatDuration(second)],
    [tc("guides.raceResults.rowBalance"), `${sign}${formatDuration(diff)}`],
  ];
}

export default function RaceResultsGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.raceResults.title"),
      description: tc("guides.raceResults.description"),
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
      { name: tc("guides.raceResults.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.raceResults.name")} lead={tc("guides.raceResults.lead")} />
      <RelatedContent refs={relatedForGuide("jak-czytac-wyniki-zawodow")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.raceResults.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.raceResults.${s}Title`)}</h2>
          <p className="text-md text-ink">{tc(`guides.raceResults.${s}Body`)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.raceResults.exampleTitle")}</h2>
        <ResultTable
          caption={tc("guides.raceResults.exampleCaption")}
          columns={[{ label: tc("guides.raceResults.colItem") }, { label: tc("guides.raceResults.colValue") }]}
          rows={exampleRows()}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.raceResults.exampleNote")}</p>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.raceResults.whyTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.raceResults.whyBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.raceResults.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.raceResults.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.raceResults.faqTitle")}</h2>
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
