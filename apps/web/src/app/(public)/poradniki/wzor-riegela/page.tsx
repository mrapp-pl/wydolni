import type { Metadata } from "next";
import Link from "next/link";
import { riegel } from "@wydolni/core/predict";
import { formatDuration } from "@wydolni/core/time";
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

const PATH = "/poradniki/wzor-riegela";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-01";
export const MODIFIED = "2026-12-01";

export const metadata: Metadata = {
  title: tc("guides.riegel.title"),
  description: tc("guides.riegel.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.riegel.title"),
    description: tc("guides.riegel.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: tc("guides.riegel.title"), description: tc("guides.riegel.description"), images: [OG_IMAGE] },
};

const HALF_KM = 21.0975;
const MARATHON_KM = 42.195;

/** Wyniki wyjściowe do tabeli: dystans (km) i czas (s). Pierwszy wiersz to przykład z tekstu. */
export const BASES = [
  { km: 10, seconds: 50 * 60 },
  { km: 10, seconds: 45 * 60 },
  { km: 10, seconds: 60 * 60 },
  { km: 5, seconds: 25 * 60 },
] as const;

const fmt = (km: number, seconds: number, to: number) => formatDuration(Math.round(riegel(seconds, km, to) ?? NaN));

export function riegelRows() {
  return BASES.map((b) => ({
    from: `${b.km} km / ${formatDuration(b.seconds)}`,
    km: b.km,
    seconds: b.seconds,
    half: fmt(b.km, b.seconds, HALF_KM),
    marathon: fmt(b.km, b.seconds, MARATHON_KM),
  }));
}

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.riegel.faq.q${n}`),
  a: tc(`guides.riegel.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/prognoza-wyniku", "toolPredict"],
  ["/kalkulatory/prognoza-maratonu", "toolMarathon"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/poradniki/pierwszy-polmaraton", "toolHalf"],
  ["/tabela-przeliczen-wynikow", "toolConversion"],
  ["/slownik", "toolGlossary"],
] as const;

export default function RiegelGuidePage() {
  const ex = riegelRows()[0]!;
  const graph = [
    articleJsonLd({
      headline: tc("guides.riegel.title"),
      description: tc("guides.riegel.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.riegel.name"), path: PATH },
    ]),
  ];
  const sec = (title: string, body: string) => (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="text-md text-ink">{body}</p>
    </section>
  );

  return (
    <>
      <PageHeader title={tc("guides.riegel.name")} lead={tc("guides.riegel.lead")} />
      <RelatedContent refs={relatedForGuide("wzor-riegela")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.riegel.disclaimer")}</GuideNote>
      {sec(tc("guides.riegel.whatTitle"), tc("guides.riegel.whatBody"))}
      {sec(
        tc("guides.riegel.exampleTitle"),
        tc("guides.riegel.exampleBody", { time10: formatDuration(ex.seconds), timeHm: ex.half, timeM: ex.marathon }),
      )}
      {sec(tc("guides.riegel.tableTitle"), tc("guides.riegel.tableBody"))}
      <Card>
        <ResultTable
          caption={tc("guides.riegel.tableCaption")}
          columns={[
            { label: tc("guides.riegel.colResult") },
            { label: tc("guides.riegel.colHm") },
            { label: tc("guides.riegel.colMarathon") },
          ]}
          rows={riegelRows().map((r) => [
            tc("guides.riegel.resultLabel", { km: r.km, time: formatDuration(r.seconds) }),
            r.half,
            r.marathon,
          ])}
        />
      </Card>
      {sec(tc("guides.riegel.limitsTitle"), tc("guides.riegel.limitsBody"))}
      {sec(tc("guides.riegel.useTitle"), tc("guides.riegel.useBody"))}
      {sec(tc("guides.riegel.sourcesTitle"), tc("guides.riegel.sourcesBody"))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.riegel.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.riegel.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.riegel.faqTitle")}</h2>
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
