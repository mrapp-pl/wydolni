import type { Metadata } from "next";
import Link from "next/link";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { calcPath } from "@/components/calc/registry";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/jaki-zegarek-do-biegania";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.watchBuy.title"),
  description: tc("guides.watchBuy.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.watchBuy.title"),
    description: tc("guides.watchBuy.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.watchBuy.title"),
    description: tc("guides.watchBuy.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.watchBuy.faq.q${n}`),
  a: tc(`guides.watchBuy.faq.a${n}`),
}));

const TOOLS = [
  ["/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", "toolExtraKm"],
  [calcPath("watchPace"), "toolWatchPace"],
  ["/poradniki/jak-czytac-tempo", "toolPace"],
  ["/poradniki/jak-zaczac-biegac", "toolStart"],
] as const;

type SectionName = "why" | "gps" | "features" | "skip" | "start";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.watchBuy.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.watchBuy.${name}Body`)}</p>
    </section>
  );
}

export default function WatchBuyGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.watchBuy.title"),
      description: tc("guides.watchBuy.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.hub.name"), path: "/poradniki" },
      { name: tc("guides.watchBuy.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.watchBuy.name")} lead={tc("guides.watchBuy.lead")} />
      <RelatedContent refs={relatedForGuide("jaki-zegarek-do-biegania")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.watchBuy.disclaimer")}</GuideNote>
      <Section name="why" />
      <Section name="gps" />
      <Section name="features" />
      <Section name="skip" />
      <Section name="start" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.watchBuy.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.watchBuy.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.watchBuy.faqTitle")}</h2>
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
