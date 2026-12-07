import type { Metadata } from "next";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { relatedForGuide } from "@wydolni/core/related-content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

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
  },
  twitter: {
    card: "summary_large_image",
    title: tc("guides.startRunning.title"),
    description: tc("guides.startRunning.description"),
  },
};

export const WEEKS = [1, 2, 3, 4] as const;

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: tc(`guides.startRunning.faq.q${n}`),
  a: tc(`guides.startRunning.faq.a${n}`),
}));

/** First entry = the single "next step" card of ArticleLayout (chosen by hand); the rest sit under "Więcej". */
const TOOLS = [
  ["/plany", "toolPlans"],
  ["/kalkulatory/wyzwanie-4-tygodnie", "toolChallenge"],
  ["/postanowienie", "toolResolution"],
  ["/kalkulatory/wyzwanie-miesieczne", "toolMonth"],
  ["/narzedzia/marszobieg", "toolRunWalk"],
  ["/poradniki/jak-sie-zmotywowac-do-biegania", "toolMotivation"],
  ["/poradniki/jak-wolno-biegac", "toolEasyPace"],
  ["/poradniki/jak-oddychac-podczas-biegania", "toolBreathing"],
  ["/poradniki/pierwszy-start-na-5-km", "toolFirst5k"],
  ["/poradniki/bieganie-z-psem", "toolDog"],
  ["/poradniki/bieganie-pod-wiatr", "toolWind"],
  ["/slownik", "toolGlossary"],
] as const;

type SectionName = "runWalk" | "freq" | "gear" | "pace" | "sources";

function Section({ name }: { name: SectionName }) {
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <SectionTitle size="lg">{tc(`guides.startRunning.${name}Title`)}</SectionTitle>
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
    breadcrumbJsonLd(articleCrumbs(tc("guides.startRunning.name"), PATH)),
  ];

  return (
    <>
            <ArticleLayout
        related={relatedForGuide("jak-zaczac-biegac")}
        title={tc("guides.startRunning.name")}
        path={PATH}
        lead={tc("guides.startRunning.lead")}
        modified={MODIFIED}
        disclaimer={tc("guides.startRunning.disclaimer")}
        links={TOOLS.map(([href, key]) => ({ href, label: tc(`guides.startRunning.${key}` as ContentKey) }))}
        faq={{ title: tc("guides.startRunning.faqTitle"), items: FAQ }}
      >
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
        <SectionTitle size="lg">{tc("guides.startRunning.mistakesTitle")}</SectionTitle>
        <ul className="list-disc pl-5 text-md text-ink">
          {(["m1", "m2", "m3", "m4"] as const).map((k) => (
            <li key={k}>{tc(`guides.startRunning.mistakes.${k}`)}</li>
          ))}
        </ul>
      </section>
      <Section name="sources" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
