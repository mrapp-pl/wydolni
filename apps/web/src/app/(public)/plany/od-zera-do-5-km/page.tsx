import type { Metadata } from "next";
import Link from "next/link";
import { RUN_WALK_STAGES, stageDurationS, stageRunMin, type RunWalkStage } from "@wydolni/core/run-walk";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { RunWalkIcsTool } from "@/components/plan/RunWalkIcsTool";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/plany/od-zera-do-5-km";

/** Daty (RRRR-MM-DD) z historii gita — do JSON-LD i OG; MODIFIED aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("plans.zero5k.title"),
  description: tc("plans.zero5k.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("plans.zero5k.title"),
    description: tc("plans.zero5k.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3, 4, 5, 6] as const).map((n) => ({
  q: tc(`plans.zero5k.faq.q${n}`),
  a: tc(`plans.zero5k.faq.a${n}`),
}));

const mainLabel = (s: RunWalkStage) =>
  s.walkMin > 0
    ? tc("plans.zero5k.rowMainRunWalk", { reps: s.reps, run: s.runMin, walk: s.walkMin })
    : tc("plans.zero5k.rowMainContinuous", { run: s.runMin });

export default function ZeroTo5kPlanPage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("plans.zero5k.title"),
      description: tc("plans.zero5k.description"),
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
      { name: tc("plans.zero5k.name"), path: PATH },
    ]),
  ];
  const sections = [
    ["forWhoTitle", "forWhoBody"],
    ["howTitle", "howBody"],
    ["paceTitle", "paceBody"],
  ] as const;

  return (
    <>
      <PageHeader title={tc("plans.zero5k.name")} lead={tc("plans.zero5k.lead")} />
      <FreeNote />
      <GuideNote>{tc("plans.zero5k.disclaimer")}</GuideNote>
      {sections.map(([h, b]) => (
        <section key={h} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`plans.zero5k.${h}`)}</h2>
          <p className="text-md text-ink">{tc(`plans.zero5k.${b}`)}</p>
        </section>
      ))}
      <Card>
        <ResultTable
          caption={tc("plans.zero5k.tableCaption")}
          columns={[
            { label: tc("plans.zero5k.colWeek"), numeric: true },
            { label: tc("plans.zero5k.colMain") },
            { label: tc("plans.zero5k.colRun"), numeric: true },
            { label: tc("plans.zero5k.colTotal"), numeric: true },
          ]}
          rows={RUN_WALK_STAGES.map((s) => [
            String(s.stage),
            mainLabel(s),
            tc("plans.zero5k.minutes", { n: stageRunMin(s) }),
            tc("plans.zero5k.minutes", { n: Math.round(stageDurationS(s) / 60) }),
          ])}
        />
        <p className="mt-2 text-md text-muted">{tc("plans.zero5k.finalNote")}</p>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{t("plans.zero5k.ics.title")}</h2>
        <p className="mb-3 mt-1 max-w-prose text-md text-ink">{t("plans.zero5k.ics.lead")}</p>
        <RunWalkIcsTool messages={pickMessages(["plans.zero5k.ics", "plan.monthGenitive"])} />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.zero5k.sourcesTitle")}</h2>
        <p className="text-md text-ink">{tc("plans.zero5k.sourcesBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("plans.zero5k.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {(
            [
              ["/narzedzia/marszobieg", "toolTimer"],
              ["/kalkulatory/tempo-czas-dystans", "toolPace"],
              ["/tempo/5-km-30-min", "toolTarget"],
              ["/narzedzia/karta-startu", "toolCard"],
            ] as const
          ).map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`plans.zero5k.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("plans.zero5k.faqTitle")}</h2>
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
