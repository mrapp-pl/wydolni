import type { Metadata } from "next";
import Link from "next/link";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/pierwsze-10-km";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("guides.first10k.title"),
  description: tc("guides.first10k.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.first10k.title"),
    description: tc("guides.first10k.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.first10k.title"),
    description: tc("guides.first10k.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.first10k.faq.q${n}`),
  a: tc(`guides.first10k.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/tempo-na-10-km", "toolPace"],
  ["/plany/10-km", "toolPlan"],
  ["/tabela-tempa/10-km", "toolTable"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/slownik", "toolGlossary"],
] as const;

export const SECTIONS = ["freq", "long", "pace", "split", "eve"] as const;
export const WEEKS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export default function First10kGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.first10k.title"),
      description: tc("guides.first10k.description"),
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
      { name: tc("guides.first10k.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.first10k.name")} lead={tc("guides.first10k.lead")} />
      <RelatedContent refs={relatedForGuide("pierwsze-10-km")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.first10k.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.first10k.${s}Title`)}</h2>
          <p className="text-md text-ink">{tc(`guides.first10k.${s}Body`)}</p>
        </section>
      ))}
      <Card>
        <ResultTable
          caption={tc("guides.first10k.weeksCaption")}
          columns={[{ label: tc("guides.first10k.colWeek") }, { label: tc("guides.first10k.colLong") }]}
          rows={WEEKS.map((n) => [String(n), tc(`guides.first10k.week${n}`)])}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.first10k.weeksNote")}</p>
      </Card>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.first10k.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.first10k.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.first10k.faqTitle")}</h2>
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
