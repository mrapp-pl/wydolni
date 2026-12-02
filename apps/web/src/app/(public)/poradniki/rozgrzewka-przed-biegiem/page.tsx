import type { Metadata } from "next";
import Link from "next/link";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/rozgrzewka-przed-biegiem";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["easy", "quality", "strides", "race", "short"] as const;

export const metadata: Metadata = {
  title: tc("guides.warmUp.title"),
  description: tc("guides.warmUp.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.warmUp.title"),
    description: tc("guides.warmUp.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.warmUp.title"),
    description: tc("guides.warmUp.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.warmUp.faq.q${n}`),
  a: tc(`guides.warmUp.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/stoper-interwalow", "toolIntervals"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/slownik/rozgrzewka", "toolWarmupTerm"],
  ["/slownik/przebiezki", "toolStridesTerm"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
];

export default function WarmUpGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.warmUp.title"),
      description: tc("guides.warmUp.description"),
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
      { name: tc("guides.warmUp.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.warmUp.name")} lead={tc("guides.warmUp.lead")} />
      <RelatedContent refs={relatedForGuide("rozgrzewka-przed-biegiem")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.warmUp.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.warmUp.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.warmUp.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.warmUp.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.warmUp.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.warmUp.faqTitle")}</h2>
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
