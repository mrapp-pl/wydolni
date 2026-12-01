import type { Metadata } from "next";
import Link from "next/link";
import { BREAK_RULES } from "@wydolni/core/plan-adapt";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/plany/powrot-po-przerwie";

/** Daty (RRRR-MM-DD) z historii gita — do JSON-LD i OG; MODIFIED aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("plans.breakReturn.title"),
  description: tc("plans.breakReturn.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("plans.breakReturn.title"),
    description: tc("plans.breakReturn.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3, 4, 5, 6] as const).map((n) => ({
  q: tc(`plans.breakReturn.faq.q${n}`),
  a: tc(`plans.breakReturn.faq.a${n}`),
}));

export default function BreakReturnPage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("plans.breakReturn.title"),
      description: tc("plans.breakReturn.description"),
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
      publisher: publisherJsonLd(),
    },
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("plans.index.home"), path: "/" },
      { name: t("plany.crumb"), path: "/plany" },
      { name: tc("plans.breakReturn.name"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={tc("plans.breakReturn.name")} lead={tc("plans.breakReturn.lead")} />
      <GuideNote>{tc("plans.breakReturn.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.breakReturn.howTitle")}</h2>
        <p className="text-md text-ink">{tc("plans.breakReturn.howBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("plans.breakReturn.tableCaption")}
          columns={[
            { label: tc("plans.breakReturn.colBreak"), numeric: true },
            { label: tc("plans.breakReturn.colWindow"), numeric: true },
            { label: tc("plans.breakReturn.colCut"), numeric: true },
            { label: tc("plans.breakReturn.colNoQuality"), numeric: true },
          ]}
          rows={BREAK_RULES.map((r) => [
            tc("plans.breakReturn.rowBreak", { days: r.fromDays }),
            tc("plans.breakReturn.rowWindow", { days: r.windowDays }),
            tc("plans.breakReturn.rowCut", { pct: Math.round((1 - r.factor) * 100) }),
            r.noQualityDays > 0
              ? tc("plans.breakReturn.rowNoQuality", { days: r.noQualityDays })
              : tc("plans.breakReturn.rowNoQualityNone"),
          ])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.breakReturn.noteTitle")}</h2>
        <p className="text-md text-ink">{tc("plans.breakReturn.noteBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("plans.breakReturn.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {(
            [
              ["/plan-na-cel", "toolGoal"],
              ["/plany/od-zera-do-5-km", "toolRunWalk"],
              ["/kalkulatory/tempo-czas-dystans", "toolPace"],
            ] as const
          ).map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`plans.breakReturn.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.breakReturn.faqTitle")}</h2>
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
