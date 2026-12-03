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

const PATH = "/poradniki/bieganie-z-kims-o-innym-tempie";
/** Date of the last content change (YYYY-MM-DD), used in JSON-LD; update when the text changes. */
export const PUBLISHED = "2026-12-02";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.pairRun.title"),
  description: tc("guides.pairRun.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.pairRun.title"),
    description: tc("guides.pairRun.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.pairRun.title"),
    description: tc("guides.pairRun.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.pairRun.faq.q${n}`),
  a: tc(`guides.pairRun.faq.a${n}`),
}));

const TOOLS = [
  [calcPath("handicap"), "toolHandicap"],
  [calcPath("paceGap"), "toolGap"],
  ["/poradniki/jak-czytac-tempo", "toolPace"],
  ["/slownik/negative-split", "toolGlossary"],
] as const;

type SectionName = "why" | "pace" | "handicap" | "meet" | "warmup";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.pairRun.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.pairRun.${name}Body`)}</p>
    </section>
  );
}

export default function PairRunGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.pairRun.title"),
      description: tc("guides.pairRun.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.hub.name"), path: "/poradniki" },
      { name: tc("guides.pairRun.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.pairRun.name")} lead={tc("guides.pairRun.lead")} />
      <RelatedContent refs={relatedForGuide("bieganie-z-kims-o-innym-tempie")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.pairRun.disclaimer")}</GuideNote>
      <Section name="why" />
      <Section name="pace" />
      <Section name="handicap" />
      <Section name="meet" />
      <Section name="warmup" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.pairRun.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.pairRun.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.pairRun.faqTitle")}</h2>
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
