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

const PATH = "/poradniki/jak-wolno-biegac";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["talk", "effort", "share", "runwalk"] as const;

export const metadata: Metadata = {
  title: tc("guides.easyPace.title"),
  description: tc("guides.easyPace.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.easyPace.title"),
    description: tc("guides.easyPace.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.easyPace.title"),
    description: tc("guides.easyPace.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.easyPace.faq.q${n}`),
  a: tc(`guides.easyPace.faq.a${n}`),
}));

/** Przykład liczony przez rdzeń: wynik 5 km w 25:00 → tempo spokojnego biegu (strefa E). */
export const EXAMPLE = { kind: "5k", timeSeconds: 1500 } as const;

const TOOLS: readonly (readonly [string, string])[] = [
  [calcPath("trainingPaces"), "toolPaces"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  [calcPath("intensitySplit"), "toolSplit"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/poradniki/jak-czytac-plan-treningowy", "toolPlan"],
  ["/slownik/tempo-rozmowne", "toolGlossary"],
];

export default function EasyPaceGuidePage() {
  const easy = zonePace(t10kFromResult(EXAMPLE) ?? 0, "E");
  const graph = [
    articleJsonLd({
      headline: tc("guides.easyPace.title"),
      description: tc("guides.easyPace.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.easyPace.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.easyPace.name")} lead={tc("guides.easyPace.lead")} />
      <RelatedContent refs={relatedForGuide("jak-wolno-biegac")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.easyPace.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.easyPace.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.easyPace.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.easyPace.exampleTitle")}</h2>
        <p className="max-w-prose text-md text-ink">
          {tc("guides.easyPace.exampleBody", { time: formatDuration(EXAMPLE.timeSeconds), fast: formatPace(easy.fast), slow: formatPace(easy.slow) })}
        </p>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.easyPace.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.easyPace.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.easyPace.faqTitle")}</h2>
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
