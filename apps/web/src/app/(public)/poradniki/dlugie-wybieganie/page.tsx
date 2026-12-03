import type { Metadata } from "next";
import Link from "next/link";
import { formatDistance } from "@wydolni/core/calculators";
import { longRunShare } from "@wydolni/core/long-run-share";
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

const PATH = "/poradniki/dlugie-wybieganie";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Przykład (wymyślone liczby): tygodnie o kilometrażu 20, 30, 40 i 50 km. */
export const EXAMPLE_WEEKLY_KM = [20, 30, 40, 50] as const;

/** Wiersze tabeli — wszystko liczy `longRunShare` z @wydolni/core (przedział 25–35% i reszta tygodnia przy 30%). */
export function exampleRows(): { weekly: string; range: string; other: string }[] {
  return EXAMPLE_WEEKLY_KM.flatMap((weekly) => {
    const r = longRunShare(weekly, (weekly * 30) / 100);
    return r
      ? [{ weekly: formatDistance(weekly), range: `${formatDistance(r.bandMinKm, 1)}–${formatDistance(r.bandMaxKm, 1)}`, other: formatDistance(r.otherKm, 1) }]
      : [];
  });
}

export const metadata: Metadata = {
  title: tc("guides.longRun.title"),
  description: tc("guides.longRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.longRun.title"),
    description: tc("guides.longRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.longRun.title"),
    description: tc("guides.longRun.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.longRun.faq.q${n}`),
  a: tc(`guides.longRun.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("longRunShare"), "toolShare"],
  [calcPath("trainingPaces"), "toolPaces"],
  [calcPath("progression"), "toolProgression"],
  ["/plany", "toolPlans"],
  ["/poradniki/ile-tygodni-przygotowan", "toolWeeks"],
] as const;

export default function LongRunGuidePage() {
  const caption = tc("guides.longRun.tableCaption");
  const graph = [
    articleJsonLd({
      headline: tc("guides.longRun.title"),
      description: tc("guides.longRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.longRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.longRun.name")} lead={tc("guides.longRun.lead")} />
      <RelatedContent refs={relatedForGuide("dlugie-wybieganie")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.longRun.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.longRun.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.longRun.whatBody")}</p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.longRun.tableTitle")}</h2>
      <Card>
        <ScrollRegion label={caption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.longRun.colWeek")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.longRun.colRange")}</th>
                <th scope="col" className="py-2 font-medium">{tc("guides.longRun.colOther")}</th>
              </tr>
            </thead>
            <tbody>
              {exampleRows().map((r) => (
                <tr key={r.weekly} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{r.weekly} km</th>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.range}</td>
                  <td className="py-2 tabular-nums text-ink">{r.other}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <p className="max-w-prose text-sm text-muted">{tc("guides.longRun.tableNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.longRun.thinkTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["t1", "t2", "t3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.longRun.think.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.longRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.longRun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.longRun.faqTitle")}</h2>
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
