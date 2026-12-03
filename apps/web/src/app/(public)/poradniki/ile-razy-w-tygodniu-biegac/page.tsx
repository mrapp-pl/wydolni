import type { Metadata } from "next";
import Link from "next/link";
import { formatDistance } from "@wydolni/core/calculators";
import { weeklyVolume } from "@wydolni/core/weekly-volume";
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

const PATH = "/poradniki/ile-razy-w-tygodniu-biegac";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

/** Przykład (wymyślone liczby): 20 km w tygodniu w średnim tempie 6:00/km, podzielone na 2–5 biegów. */
export const EXAMPLE = { weeklyKm: 20, paceSecPerKm: 360, runs: [2, 3, 4, 5] } as const;

/** Wiersze tabeli — wszystko liczy `weeklyVolume` z @wydolni/core. */
export function exampleRows(): { runs: number; kmPerRun: string; timePerRun: string; weekTime: string }[] {
  return EXAMPLE.runs.flatMap((runs) => {
    const v = weeklyVolume(EXAMPLE.weeklyKm, EXAMPLE.paceSecPerKm, runs);
    return v ? [{ runs, kmPerRun: formatDistance(v.kmPerRun, 1), timePerRun: formatDuration(v.secondsPerRun), weekTime: formatDuration(v.weeklySeconds) }] : [];
  });
}

export const metadata: Metadata = {
  title: tc("guides.runsPerWeek.title"),
  description: tc("guides.runsPerWeek.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runsPerWeek.title"),
    description: tc("guides.runsPerWeek.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runsPerWeek.title"),
    description: tc("guides.runsPerWeek.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runsPerWeek.faq.q${n}`),
  a: tc(`guides.runsPerWeek.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("weeklyVolume"), "toolVolume"],
  [calcPath("progression"), "toolProgression"],
  [calcPath("longRunShare"), "toolLongRun"],
  ["/plany", "toolPlans"],
  ["/poradniki/ile-tygodni-przygotowan", "toolWeeks"],
] as const;

export default function RunsPerWeekGuidePage() {
  const caption = tc("guides.runsPerWeek.tableCaption", { km: formatDistance(EXAMPLE.weeklyKm), pace: formatPace(EXAMPLE.paceSecPerKm) });
  const graph = [
    articleJsonLd({ headline: tc("guides.runsPerWeek.title"), description: tc("guides.runsPerWeek.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.runsPerWeek.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.runsPerWeek.name")} lead={tc("guides.runsPerWeek.lead")} />
      <RelatedContent refs={relatedForGuide("ile-razy-w-tygodniu-biegac")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.runsPerWeek.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runsPerWeek.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.runsPerWeek.whatBody")}</p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.runsPerWeek.tableTitle")}</h2>
      <Card>
        <ScrollRegion label={caption}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{caption}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.runsPerWeek.colRuns")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.runsPerWeek.colKm")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{tc("guides.runsPerWeek.colTime")}</th>
                <th scope="col" className="py-2 font-medium">{tc("guides.runsPerWeek.colWeek")}</th>
              </tr>
            </thead>
            <tbody>
              {exampleRows().map((r) => (
                <tr key={r.runs} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{r.runs}</th>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.kmPerRun}</td>
                  <td className="py-2 pr-3 tabular-nums text-ink">{r.timePerRun}</td>
                  <td className="py-2 tabular-nums text-ink">{r.weekTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <p className="max-w-prose text-sm text-muted">{tc("guides.runsPerWeek.tableNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runsPerWeek.thinkTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["t1", "t2", "t3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.runsPerWeek.think.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runsPerWeek.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.runsPerWeek.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runsPerWeek.faqTitle")}</h2>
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
