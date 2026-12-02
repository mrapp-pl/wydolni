import type { Metadata } from "next";
import Link from "next/link";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, publisherJsonLd } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/pierwszy-maraton";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.firstMarathon.title"),
  description: tc("guides.firstMarathon.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.firstMarathon.title"),
    description: tc("guides.firstMarathon.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.firstMarathon.title"),
    description: tc("guides.firstMarathon.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.firstMarathon.faq.q${n}`),
  a: tc(`guides.firstMarathon.faq.a${n}`),
}));

const TOOLS = [
  ["/plan-na-cel", "toolPlan"],
  ["/plany/maraton", "toolPlanPage"],
  ["/poradniki/tapering-przed-maratonem", "toolTaperGuide"],
  ["/poradniki/ile-tygodni-przygotowan", "toolWeeks"],
  ["/poradniki/jak-rozlozyc-tempo-na-dystansie", "toolPacing"],
  [calcPath("marathon"), "toolPredict"],
  ["/narzedzia/poranek-startu", "toolMorning"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/tempo/maraton-4-00", "toolTempo"],
  ["/slownik/sciana-maratonska", "toolWall"],
] as const;

export default function FirstMarathonGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.firstMarathon.title"),
      description: tc("guides.firstMarathon.description"),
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
      { name: tc("guides.firstMarathon.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.firstMarathon.name")} lead={tc("guides.firstMarathon.lead")} />
      <RelatedContent refs={relatedForGuide("pierwszy-maraton")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.firstMarathon.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s1Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s1Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s2Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s2Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s3Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s3Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s4Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s4Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s5Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s5Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s6Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s6Body")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.s7Title")}</h2>
        <p className="text-md text-ink">{tc("guides.firstMarathon.s7Body")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.firstMarathon.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstMarathon.faqTitle")}</h2>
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
