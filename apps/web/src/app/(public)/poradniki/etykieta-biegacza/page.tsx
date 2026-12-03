import type { Metadata } from "next";
import Link from "next/link";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/etykieta-biegacza";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["side", "group", "dog", "bike", "headphones", "race", "clean"] as const;

export const metadata: Metadata = {
  title: tc("guides.runningEtiquette.title"),
  description: tc("guides.runningEtiquette.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.runningEtiquette.title"),
    description: tc("guides.runningEtiquette.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.runningEtiquette.title"),
    description: tc("guides.runningEtiquette.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.runningEtiquette.faq.q${n}`),
  a: tc(`guides.runningEtiquette.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/grupy-tempa", "toolPaceGroups"],
  ["/poradniki/jak-wybrac-klub-biegowy", "toolClubGuide"],
  ["/poradniki/bieganie-z-psem", "toolDog"],
  ["/poradniki/bieganie-po-zmroku", "toolDark"],
  ["/poradniki/pierwszy-parkrun", "toolParkrun"],
  ["/poradniki/fale-startowe-na-biegu", "toolWaves"],
];

export default function RunningEtiquetteGuidePage() {
  const graph = [
    articleJsonLd({ headline: tc("guides.runningEtiquette.title"), description: tc("guides.runningEtiquette.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.runningEtiquette.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.runningEtiquette.name")} lead={tc("guides.runningEtiquette.lead")} />
      <RelatedContent refs={relatedForGuide("etykieta-biegacza")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.runningEtiquette.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.runningEtiquette.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.runningEtiquette.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runningEtiquette.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.runningEtiquette.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.runningEtiquette.faqTitle")}</h2>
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
