import type { Metadata } from "next";
import Link from "next/link";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/jak-zaczac-biegac";
/** Data ostatniej zmiany treści (RRRR-MM-DD) — do JSON-LD; aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: tc("guides.startRunning.title"),
  description: tc("guides.startRunning.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: tc("guides.startRunning.title"),
    description: tc("guides.startRunning.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.startRunning.title"),
    description: tc("guides.startRunning.description"),
    images: [OG_IMAGE],
  },
};

export const WEEKS = [1, 2, 3, 4] as const;

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.startRunning.faq.q${n}`),
  a: tc(`guides.startRunning.faq.a${n}`),
}));

const TOOLS = [
  ["/kalkulatory/wyzwanie-4-tygodnie", "toolChallenge"],
  ["/postanowienie", "toolResolution"],
  ["/kalkulatory/wyzwanie-miesieczne", "toolMonth"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/plany", "toolPlans"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/poradniki/bieganie-z-psem", "toolDog"],
  ["/poradniki/bieganie-pod-wiatr", "toolWind"],
  ["/slownik", "toolGlossary"],
] as const;

type SectionName = "runWalk" | "freq" | "gear" | "pace" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{tc(`guides.startRunning.${name}Title`)}</h2>
      <p className="text-md text-ink">{tc(`guides.startRunning.${name}Body`)}</p>
    </section>
  );
}

export default function StartRunningGuidePage() {
  const graph = [
    articleJsonLd({
      headline: tc("guides.startRunning.title"),
      description: tc("guides.startRunning.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: tc("guides.startRunning.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={tc("guides.startRunning.name")} lead={tc("guides.startRunning.lead")} />
      <RelatedContent refs={relatedForGuide("jak-zaczac-biegac")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{tc("guides.startRunning.disclaimer")}</GuideNote>
      <Section name="runWalk" />
      <Section name="freq" />
      <Card>
        <ResultTable
          caption={tc("guides.startRunning.weeksCaption")}
          columns={[{ label: tc("guides.startRunning.colWeek") }, { label: tc("guides.startRunning.colSession") }]}
          rows={WEEKS.map((n) => [tc(`guides.startRunning.week${n}`), tc(`guides.startRunning.session${n}`)])}
        />
        <p className="mt-2 text-md text-ink">{tc("guides.startRunning.weeksNote")}</p>
      </Card>
      <Section name="gear" />
      <Section name="pace" />
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.startRunning.mistakesTitle")}</h2>
        <ul className="list-disc pl-5 text-md text-ink">
          {(["m1", "m2", "m3", "m4"] as const).map((k) => (
            <li key={k}>{tc(`guides.startRunning.mistakes.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Section name="sources" />
      <Card>
        <h2 className="text-lg font-semibold text-ink">{tc("guides.startRunning.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {TOOLS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {tc(`guides.startRunning.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{tc("guides.startRunning.faqTitle")}</h2>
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
