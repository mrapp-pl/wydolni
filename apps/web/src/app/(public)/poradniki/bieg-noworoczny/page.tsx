import type { Metadata } from "next";
import Link from "next/link";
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

const PATH = "/poradniki/bieg-noworoczny";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("guides.newYearRun.title"),
  description: tc("guides.newYearRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.newYearRun.title"),
    description: tc("guides.newYearRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.newYearRun.faq.q${n}`),
  a: tc(`guides.newYearRun.faq.a${n}`),
}));

const ROWS = ["limit", "pack", "time", "kids", "dress"] as const;

const TOOLS = [
  ["/plany/od-zera-do-5-km", "toolPlan"],
  ["/poradniki/ubior-na-bieganie-zima", "toolOutfit"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/narzedzia/karta-startu", "toolCard"],
  ["/plan-na-cel", "toolGoal"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
] as const;

export default function NewYearRunGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.newYearRun.title"),
      description: tc("guides.newYearRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.newYearRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.newYearRun.name")} lead={tc("guides.newYearRun.lead")} />
      <RelatedContent refs={relatedForGuide("bieg-noworoczny")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.newYearRun.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.newYearRun.signupTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.newYearRun.signupBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.newYearRun.checkTitle")}</h2>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.newYearRun.checkCaption")}
          columns={[{ label: tc("guides.newYearRun.colAsk") }, { label: tc("guides.newYearRun.colWhy") }]}
          rows={ROWS.map((r) => [tc(`guides.newYearRun.rows.${r}Ask`), tc(`guides.newYearRun.rows.${r}Why`)])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.newYearRun.bagTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.newYearRun.bagBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.newYearRun.paceTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.newYearRun.paceBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.newYearRun.sourcesTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.newYearRun.sourcesBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.newYearRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.newYearRun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.newYearRun.faqTitle")}</h2>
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
