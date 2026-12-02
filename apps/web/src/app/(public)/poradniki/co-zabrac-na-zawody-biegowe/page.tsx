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

const PATH = "/poradniki/co-zabrac-na-zawody-biegowe";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["evening", "morning", "after"] as const;

export const metadata: Metadata = {
  title: tc("guides.raceChecklist.title"),
  description: tc("guides.raceChecklist.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.raceChecklist.title"),
    description: tc("guides.raceChecklist.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.raceChecklist.title"),
    description: tc("guides.raceChecklist.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.raceChecklist.faq.q${n}`),
  a: tc(`guides.raceChecklist.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/poradniki/odbior-pakietu-startowego", "toolPack"],
  ["/kalkulatory/co-zalozyc-na-bieg", "toolOutfit"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/slownik/pomiar-czasu-chipem", "toolChip"],
];
const ITEMS = [1, 2, 3, 4, 5] as const;

export default function RaceChecklistGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.raceChecklist.title"),
      description: tc("guides.raceChecklist.description"),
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
      { name: tc("guides.raceChecklist.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.raceChecklist.name")} lead={tc("guides.raceChecklist.lead")} />
      <RelatedContent refs={relatedForGuide("co-zabrac-na-zawody-biegowe")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.raceChecklist.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.raceChecklist.${s}Title` as ContentKey)}</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-md text-ink">
            {ITEMS.map((n) => (
              <li key={n}>{tc(`guides.raceChecklist.${s}.i${n}` as ContentKey)}</li>
            ))}
          </ul>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.raceChecklist.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.raceChecklist.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.raceChecklist.faqTitle")}</h2>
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
