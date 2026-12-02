import type { Metadata } from "next";
import Link from "next/link";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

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
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.travelBeforeRace.title"),
    description: tc("guides.travelBeforeRace.description"),
    images: [OG_IMAGE],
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
    {
      "@type": "Article",
      headline: tc("guides.travelBeforeRace.title"),
      description: tc("guides.travelBeforeRace.description"),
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
      { name: tc("guides.travelBeforeRace.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.travelBeforeRace.name")} lead={tc("guides.travelBeforeRace.lead")} />
      <RelatedContent refs={relatedForGuide("dojazd-i-nocleg-przed-startem")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.travelBeforeRace.disclaimer")}</GuideNote>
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
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.travelBeforeRace.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.travelBeforeRace.faqTitle")}</h2>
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
