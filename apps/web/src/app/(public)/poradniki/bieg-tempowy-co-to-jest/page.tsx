import type { Metadata } from "next";
import Link from "next/link";
import { t10kFromResult, zonePace } from "@wydolni/core/paces";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/bieg-tempowy-co-to-jest";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["what", "feel", "session", "who"] as const;

export const metadata: Metadata = {
  title: tc("guides.tempoRun.title"),
  description: tc("guides.tempoRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.tempoRun.title"),
    description: tc("guides.tempoRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.tempoRun.title"),
    description: tc("guides.tempoRun.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.tempoRun.faq.q${n}`),
  a: tc(`guides.tempoRun.faq.a${n}`),
}));

/** Przykład liczony przez rdzeń: wynik 5 km w 25:00 → tempo biegu tempowego (strefa Q). */
export const EXAMPLE = { kind: "10k", timeSeconds: 3000 } as const;

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("tempoSession"), "toolSession"],
  [calcPath("trainingPaces"), "toolPaces"],
  [calcPath("intensitySplit"), "toolSplit"],
  ["/poradniki/interwaly-biegowe", "toolIntervals"],
  ["/poradniki/jak-wolno-biegac", "toolEasy"],
  ["/slownik/bieg-tempowy", "toolGlossary"],
];

export default function TempoRunGuidePage() {
  const tempo = zonePace(t10kFromResult(EXAMPLE) ?? 0, "Q");
  const graph = [
    articleJsonLd({
      headline: tc("guides.tempoRun.title"),
      description: tc("guides.tempoRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.tempoRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.tempoRun.name")} lead={tc("guides.tempoRun.lead")} />
      <RelatedContent refs={relatedForGuide("bieg-tempowy-co-to-jest")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.tempoRun.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.tempoRun.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.tempoRun.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.tempoRun.exampleTitle")}</h2>
        <p className="max-w-prose text-md text-ink">
          {tc("guides.tempoRun.exampleBody", { time: formatDuration(EXAMPLE.timeSeconds), fast: formatPace(tempo.fast), slow: formatPace(tempo.slow) })}
        </p>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.tempoRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.tempoRun.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.tempoRun.faqTitle")}</h2>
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
