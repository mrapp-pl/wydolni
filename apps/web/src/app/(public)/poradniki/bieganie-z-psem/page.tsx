import type { Metadata } from "next";
import Link from "next/link";
import { relatedForGuide } from "@wydolni/core/related-content";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { RelatedContent } from "@/components/site/RelatedContent";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/bieganie-z-psem";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.dogRun.title"),
  description: tc("guides.dogRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.dogRun.title"),
    description: tc("guides.dogRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.dogRun.title"),
    description: tc("guides.dogRun.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.dogRun.faq.q${n}`),
  a: tc(`guides.dogRun.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("heat"), "toolHeat"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/slownik", "toolGlossary"],
] as const;

type SectionName = "gear" | "start" | "surface" | "etiquette" | "race" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.dogRun.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.dogRun.${name}Body`)}</p>
    </section>
  );
}

export default function DogRunGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.dogRun.title"),
      description: tc("guides.dogRun.description"),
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
      { name: tc("guides.hub.name"), path: "/poradniki" },
      { name: tc("guides.dogRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.dogRun.name")} lead={tc("guides.dogRun.lead")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.dogRun.disclaimer")}</GuideNote>
      <Section name="gear" />
      <Section name="start" />
      <Section name="surface" />
      <Section name="etiquette" />
      <Section name="race" />
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.dogRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.dogRun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <RelatedContent refs={relatedForGuide("bieganie-z-psem")} />
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.dogRun.faqTitle")}</h2>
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
