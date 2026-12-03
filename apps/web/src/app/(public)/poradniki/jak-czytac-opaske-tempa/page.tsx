import type { Metadata } from "next";
import Link from "next/link";
import { BAD_DAY_FROM_KM, BAD_DAY_SLOWDOWN, CAUTIOUS_SLOWDOWN, paceBandScenarios, raceDistanceKm } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { PaceBandTable } from "@/components/calc/PaceBandTable";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { UpdatedOn } from "@/components/site/UpdatedOn";

const PATH = "/poradniki/jak-czytac-opaske-tempa";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-12-03";
export const MODIFIED = "2026-12-03";

/** Examples: half marathon in 1:45:00 and marathon in 4:00:00 (pages /tempo/polmaraton-1-45 and /tempo/maraton-4-00). */
export const EXAMPLES = [
  { key: "distanceHalf", distanceKm: raceDistanceKm("hm"), goalSeconds: 105 * 60 },
  { key: "distanceMarathon", distanceKm: raceDistanceKm("marathon"), goalSeconds: 240 * 60 },
] as const;

export const metadata: Metadata = {
  title: tc("guides.paceBandGuide.title"),
  description: tc("guides.paceBandGuide.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.paceBandGuide.title"),
    description: tc("guides.paceBandGuide.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.paceBandGuide.title"),
    description: tc("guides.paceBandGuide.description"),
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.paceBandGuide.faq.q${n}`),
  a: tc(`guides.paceBandGuide.faq.a${n}`),
}));

const TOOLS = [
  ["/narzedzia/tabliczka-tempa", "toolBand"],
  ["/narzedzia/negative-split", "toolNegative"],
  ["/poradniki/jak-rozlozyc-tempo-na-dystansie", "toolPacing"],
  ["/poradniki/zajac-na-zawodach", "toolPacers"],
  ["/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", "toolWatch"],
  ["/slownik/opaska-tempa", "toolGlossary"],
] as const;

export default function PaceBandGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.paceBandGuide.title"),
      description: tc("guides.paceBandGuide.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.paceBandGuide.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.paceBandGuide.name")} lead={tc("guides.paceBandGuide.lead")} />
      <RelatedContent refs={relatedForGuide("jak-czytac-opaske-tempa")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.paceBandGuide.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.whatTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.paceBandGuide.whatBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.columnsTitle")}</h2>
        <p className="text-md text-ink">
          {tc("guides.paceBandGuide.columnsBody", {
            cautious: Math.round(CAUTIOUS_SLOWDOWN * 100),
            bad: Math.round(BAD_DAY_SLOWDOWN * 100),
            badKm: BAD_DAY_FROM_KM,
          })}
        </p>
      </section>
      <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.examplesTitle")}</h2>
      {EXAMPLES.map((ex) => {
        const caption = tc("guides.paceBandGuide.tableCaption", {
          distance: tc(`guides.paceBandGuide.${ex.key}`, { time: formatDuration(ex.goalSeconds) }),
        });
        return (
          <Card key={ex.key}>
            <h3 className="pb-2 text-sm font-semibold text-ink">{caption}</h3>
            <PaceBandTable scenarios={paceBandScenarios({ distanceKm: ex.distanceKm, goalSeconds: ex.goalSeconds })} />
          </Card>
        );
      })}
      <p className="max-w-prose text-sm text-muted">{tc("guides.paceBandGuide.tableNote")}</p>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.evenTitle")}</h2>
        <p className="text-md text-ink">{tc("guides.paceBandGuide.evenBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.crowdTitle")}</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {(["c1", "c2", "c3"] as const).map((k) => (
            <li key={k} className="text-md text-ink">{tc(`guides.paceBandGuide.crowd.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.paceBandGuide.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.paceBandGuide.faqTitle")}</h2>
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
