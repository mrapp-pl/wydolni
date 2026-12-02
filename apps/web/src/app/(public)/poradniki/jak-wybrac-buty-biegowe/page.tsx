import type { Metadata } from "next";
import Link from "next/link";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { RelatedContent } from "@/components/site/RelatedContent";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/jak-wybrac-buty-biegowe";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.shoes.title"),
  description: tc("guides.shoes.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.shoes.title"),
    description: tc("guides.shoes.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.shoes.title"),
    description: tc("guides.shoes.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.shoes.faq.q${n}`),
  a: tc(`guides.shoes.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/co-zalozyc-na-bieg", "toolOutfit"],
  ["/poradniki/koszt-butow-na-kilometr", "toolCostGuide"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/plany", "toolPlans"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["surface", "cushion", "size", "fitting", "replace"] as const;

export default function ShoesGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.shoes.title"),
      description: tc("guides.shoes.description"),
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
      { name: tc("guides.shoes.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.shoes.name")} lead={tc("guides.shoes.lead")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.shoes.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.shoes.${s}Title`)}</h2>
          <p className="text-md text-ink">{tc(`guides.shoes.${s}Body`)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.shoes.checklistTitle")}</h2>
        <ul className="mt-2 list-disc pl-5 text-md text-ink">
          {(["c1", "c2", "c3", "c4", "c5"] as const).map((k) => (
            <li key={k}>{tc(`guides.shoes.checklist.${k}`)}</li>
          ))}
        </ul>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.shoes.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.shoes.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <RelatedContent refs={relatedForGuide("jak-wybrac-buty-biegowe")} />
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.shoes.faqTitle")}</h2>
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
