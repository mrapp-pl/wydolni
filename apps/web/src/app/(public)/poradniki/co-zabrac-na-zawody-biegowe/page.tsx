import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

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
    articleJsonLd({
      headline: tc("guides.raceChecklist.title"),
      description: tc("guides.raceChecklist.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.raceChecklist.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        title={tc("guides.raceChecklist.name")}
        path={PATH}
        lead={tc("guides.raceChecklist.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.raceChecklist.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.raceChecklist.${key}` as ContentKey) }))}
        related={relatedForGuide("co-zabrac-na-zawody-biegowe")}
        faq={{ title: tc("guides.raceChecklist.faqTitle"), items: FAQ }}
      >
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
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
