import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { relatedForGuide } from "@wydolni/core/related-content";

const PATH = "/poradniki/dojazd-i-nocleg-przed-startem";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.travelBeforeRace.title"),
  description: tc("guides.travelBeforeRace.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.travelBeforeRace.title"),
    description: tc("guides.travelBeforeRace.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.travelBeforeRace.title"),
    description: tc("guides.travelBeforeRace.description"),
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.travelBeforeRace.faq.q${n}`),
  a: tc(`guides.travelBeforeRace.faq.a${n}`),
}));

const TOOLS = [
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/starty", "toolStarts"],
  ["/narzedzia/karta-startu", "toolCard"],
  ["/poradniki/odbior-pakietu-startowego", "toolPack"],
  ["/slownik/depozyt-przechowalnia", "toolGlossary"],
] as const;

export default function TravelGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.travelBeforeRace.title"),
      description: tc("guides.travelBeforeRace.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(tc("guides.travelBeforeRace.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("dojazd-i-nocleg-przed-startem")}
        title={tc("guides.travelBeforeRace.name")}
        path={PATH}
        lead={tc("guides.travelBeforeRace.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.travelBeforeRace.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.travelBeforeRace.${key}` as ContentKey) }))}
        related={relatedForGuide("dojazd-i-nocleg-przed-startem")}
        faq={{ title: tc("guides.travelBeforeRace.faqTitle"), items: FAQ }}
      >
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.s1Title")}</h2>
        <p className="text-md text-ink">{tc("guides.travelBeforeRace.s1Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.s2Title")}</h2>
        <p className="text-md text-ink">{tc("guides.travelBeforeRace.s2Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.s3Title")}</h2>
        <p className="text-md text-ink">{tc("guides.travelBeforeRace.s3Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.s4Title")}</h2>
        <p className="text-md text-ink">{tc("guides.travelBeforeRace.s4Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.s5Title")}</h2>
        <p className="text-md text-ink">{tc("guides.travelBeforeRace.s5Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.s6Title")}</h2>
        <p className="text-md text-ink">{tc("guides.travelBeforeRace.s6Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.bufferTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["b1", "b2", "b3", "b4", "b5"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.travelBeforeRace.buffer.${k}`)}</li>
          ))}
        </ul>
      </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
