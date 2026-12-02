import type { Metadata } from "next";
import Link from "next/link";
import { formatDuration, formatPace, paceFrom } from "@wydolni/core/time";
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

const PATH = "/poradniki/pierwszy-parkrun";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-01";
export const MODIFIED = "2026-12-01";

export const metadata: Metadata = {
  title: tc("guides.parkrun.title"),
  description: tc("guides.parkrun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.parkrun.title"),
    description: tc("guides.parkrun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.parkrun.title"),
    description: tc("guides.parkrun.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.parkrun.faq.q${n}`),
  a: tc(`guides.parkrun.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/tempo-na-5-km", "toolPace"],
  ["/tabela-tempa/5-km", "toolTable"],
  ["/plany/od-zera-do-5-km", "toolPlan"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/kalkulatory/prognoza-wyniku", "toolPrediction"],
] as const;

export const SECTIONS = ["how", "sign", "bring", "pace"] as const;
/** Przykładowe czasy na 5 km w minutach. */
export const TIMES_MIN = [20, 25, 30, 35, 40, 45, 50] as const;

export function parkrunRows(): string[][] {
  return TIMES_MIN.map((min) => {
    const pace = paceFrom(min * 60, 5);
    return [formatDuration(min * 60), pace === null ? "--:--" : formatPace(pace)];
  });
}

export default function FirstParkrunGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.parkrun.title"),
      description: tc("guides.parkrun.description"),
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
      { name: tc("guides.parkrun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.parkrun.name")} lead={tc("guides.parkrun.lead")} />
      <RelatedContent refs={relatedForGuide("pierwszy-parkrun")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.parkrun.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.parkrun.${s}Title`)}</h2>
          <p className="text-md text-ink">{tc(`guides.parkrun.${s}Body`)}</p>
        </section>
      ))}
      <Card>
        <ResultTable
          caption={tc("guides.parkrun.timesCaption")}
          columns={[{ label: tc("guides.parkrun.colTime") }, { label: tc("guides.parkrun.colPace") }]}
          rows={parkrunRows()}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.parkrun.timesNote")}</p>
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.parkrun.afterTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.parkrun.afterBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.parkrun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.parkrun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.parkrun.faqTitle")}</h2>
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
