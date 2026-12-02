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

const PATH = "/poradniki/pierwszy-start-na-5-km";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: tc("guides.firstRace5k.title"),
  description: tc("guides.firstRace5k.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.firstRace5k.title"),
    description: tc("guides.firstRace5k.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.firstRace5k.faq.q${n}`),
  a: tc(`guides.firstRace5k.faq.a${n}`),
}));

const ROWS = ["d7", "d4", "d2", "d1", "d0"] as const;

const TOOLS = [
  ["/narzedzia/karta-startu", "toolCard"],
  ["/narzedzia/torba-startowa", "toolBag"],
  ["/plany/od-zera-do-5-km", "toolPlan"],
  ["/kalkulatory/tempo-czas-dystans", "toolPace"],
  ["/kalkulatory/prognoza-wyniku", "toolPredict"],
  ["/poradniki/jaki-dystans-na-pierwszy-start", "toolWhichDistance"],
] as const;

export default function FirstRace5kGuidePage() {
  const graph = [
    {
      "@type": "Article",
      headline: tc("guides.firstRace5k.title"),
      description: tc("guides.firstRace5k.description"),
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
      { name: tc("guides.firstRace5k.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.firstRace5k.name")} lead={tc("guides.firstRace5k.lead")} />
      <RelatedContent refs={relatedForGuide("pierwszy-start-na-5-km")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.firstRace5k.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.weekTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstRace5k.weekBody")}</p>
      </section>
      <Card>
        <ResultTable
          caption={tc("guides.firstRace5k.weekCaption")}
          columns={[{ label: tc("guides.firstRace5k.colWhen") }, { label: tc("guides.firstRace5k.colWhat") }]}
          rows={ROWS.map((r) => [tc(`guides.firstRace5k.rows.${r}When`), tc(`guides.firstRace5k.rows.${r}What`)])}
        />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.paceTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstRace5k.paceBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.sourcesTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.firstRace5k.sourcesBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.firstRace5k.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.firstRace5k.faqTitle")}</h2>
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
