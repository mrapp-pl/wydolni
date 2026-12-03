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

const PATH = "/poradniki/jak-wybrac-klub-biegowy";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

export const SECTIONS = ["pace", "beginners", "place", "cost", "ask", "bring", "own"] as const;

export const metadata: Metadata = {
  title: tc("guides.clubChoice.title"),
  description: tc("guides.clubChoice.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.clubChoice.title"),
    description: tc("guides.clubChoice.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.clubChoice.title"),
    description: tc("guides.clubChoice.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.clubChoice.faq.q${n}`),
  a: tc(`guides.clubChoice.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/narzedzia/trening-grupowy", "toolGroupSession"],
  ["/narzedzia/grupy-tempa", "toolPaceGroups"],
  ["/dla-klubow", "toolClubs"],
  ["/poradniki/grupa-biegowa-dla-poczatkujacych", "toolBeginners"],
  ["/kalkulatory/tempa-treningowe", "toolPaces"],
  ["/slownik/tempo-rozmowne", "toolPaceTerm"],
  ["/slownik/parkrun", "toolParkrunTerm"],
];

export default function ClubChoiceGuidePage() {
  const graph = [
    articleJsonLd({ headline: tc("guides.clubChoice.title"), description: tc("guides.clubChoice.description"), path: PATH, datePublished: PUBLISHED, dateModified: MODIFIED }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.clubChoice.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.clubChoice.name")} lead={tc("guides.clubChoice.lead")} />
      <RelatedContent refs={relatedForGuide("jak-wybrac-klub-biegowy")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.clubChoice.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.clubChoice.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.clubChoice.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.clubChoice.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.clubChoice.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.clubChoice.faqTitle")}</h2>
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
