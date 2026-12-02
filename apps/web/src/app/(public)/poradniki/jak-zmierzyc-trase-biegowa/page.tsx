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

const PATH = "/poradniki/jak-zmierzyc-trase-biegowa";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const SECTIONS = ["map", "line", "check", "loops"] as const;

export const metadata: Metadata = {
  title: tc("guides.measureRoute.title"),
  description: tc("guides.measureRoute.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.measureRoute.title"),
    description: tc("guides.measureRoute.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.measureRoute.title"),
    description: tc("guides.measureRoute.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.measureRoute.faq.q${n}`),
  a: tc(`guides.measureRoute.faq.a${n}`),
}));

const TOOLS: readonly (readonly [string, string])[] = [
  ["/kalkulatory/ile-petli", "toolLoops"],
  ["/kalkulatory/korekta-trasy", "toolCourse"],
  ["/trasy", "toolRoutes"],
  ["/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", "toolGps"],
  ["/poradniki/bieznia-lekkoatletyczna", "toolTrack"],
];

export default function MeasureRouteGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.measureRoute.title"),
      description: tc("guides.measureRoute.description"),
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
      { name: tc("guides.measureRoute.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.measureRoute.name")} lead={tc("guides.measureRoute.lead")} />
      <RelatedContent refs={relatedForGuide("jak-zmierzyc-trase-biegowa")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.measureRoute.disclaimer")}</GuideNote>
      {SECTIONS.map((s) => (
        <section key={s} className="flex max-w-prose flex-col gap-2">
          <h2 className="text-lg font-semibold text-ink">{tc(`guides.measureRoute.${s}Title` as ContentKey)}</h2>
          <p className="text-md text-ink">{tc(`guides.measureRoute.${s}Body` as ContentKey)}</p>
        </section>
      ))}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.measureRoute.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.measureRoute.${key}` as ContentKey)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.measureRoute.faqTitle")}</h2>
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
