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

const PATH = "/poradniki/odbior-pakietu-startowego";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["dayBefore", "pack", "check", "morning"] as const;

export const metadata: Metadata = {
  title: tc("guides.racePack.title"),
  description: tc("guides.racePack.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.racePack.title"),
    description: tc("guides.racePack.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.racePack.title"),
    description: tc("guides.racePack.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.racePack.faq.q${n}`),
  a: tc(`guides.racePack.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/narzedzia/karta-startu", "toolCard"],
  ["/poradniki/co-zabrac-na-zawody-biegowe", "toolChecklist"],
  ["/starty", "toolStarty"],
  ["/slownik", "toolGlossary"],
];

export default function RacePackGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.racePack.title"),
      description: tc("guides.racePack.description"),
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
      { name: tc("guides.racePack.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.racePack.name")} lead={tc("guides.racePack.lead")} />
      <RelatedContent refs={relatedForGuide("odbior-pakietu-startowego")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.racePack.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.racePack.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.racePack.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.racePack.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.racePack.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.racePack.faqTitle")}</h2>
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
