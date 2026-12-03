import type { Metadata } from "next";
import Link from "next/link";
import { formatDecimal, kmEffort } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { RelatedContent } from "@/components/site/RelatedContent";
import { PageHeader } from "@/components/ui/PageHeader";
import { UpdatedOn } from "@/components/site/UpdatedOn";
import { FreeNote } from "@/components/site/FreeNote";
import { GuideNote } from "@/components/site/GuideNote";

const PATH = "/poradniki/trasa-biegu-gorskiego";

/** Daty (RRRR-MM-DD) z historii gita — do JSON-LD i OG; MODIFIED aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-12-02";

export const metadata: Metadata = {
  title: t("trailGuide.title"),
  description: t("trailGuide.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: t("trailGuide.title"),
    description: t("trailGuide.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: t(`trailGuide.faq.q${n}`),
  a: t(`trailGuide.faq.a${n}`),
}));

const EXAMPLES = [
  { label: "routeShort", km: 25, gain: 1200 },
  { label: "routeMarathon", km: 42, gain: 2400 },
  { label: "routeUltra", km: 100, gain: 5000 },
] as const;

export default function TrailRouteGuidePage() {
  const graph = [
    articleJsonLd({
      headline: t("trailGuide.title"),
      description: t("trailGuide.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd([
      { name: tc("guides.home"), path: "/" },
      { name: t("trailGuide.name"), path: PATH },
    ]),
  ];
  const section = (title: "gainTitle" | "effortTitle" | "paceTitle" | "cutoffTitle" | "sourcesTitle", body: "gainBody" | "effortBody" | "paceBody" | "cutoffBody" | "sourcesBody") => (
    <section className="flex max-w-prose flex-col gap-2">
      <h2 className="text-lg font-semibold text-ink">{t(`trailGuide.${title}`)}</h2>
      <p className="text-md text-ink">{t(`trailGuide.${body}`)}</p>
    </section>
  );

  return (
    <>
      <PageHeader title={t("trailGuide.name")} lead={t("trailGuide.lead")} />
      <RelatedContent refs={relatedForGuide("trasa-biegu-gorskiego")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{t("trailGuide.disclaimer")}</GuideNote>
      {section("gainTitle", "gainBody")}
      {section("effortTitle", "effortBody")}
      <Card>
        <ResultTable
          caption={t("trailGuide.effortCaption")}
          columns={[
            { label: t("trailGuide.colRoute") },
            { label: t("trailGuide.colDistance"), numeric: true },
            { label: t("trailGuide.colGain"), numeric: true },
            { label: t("trailGuide.colEffort"), numeric: true },
          ]}
          rows={EXAMPLES.map((e) => [
            t(`trailGuide.${e.label}`),
            t("trailGuide.km", { n: e.km }),
            t("trailGuide.meters", { n: e.gain }),
            t("trailGuide.km", { n: formatDecimal(kmEffort(e.km, e.gain)!.effortKm, 0) }),
          ])}
        />
      </Card>
      {section("paceTitle", "paceBody")}
      {section("cutoffTitle", "cutoffBody")}
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("trailGuide.mistakesTitle")}</h2>
        <ul className="list-disc pl-5 text-md text-ink">
          {([1, 2, 3] as const).map((n) => (
            <li key={n}>{t(`trailGuide.mistakes.m${n}`)}</li>
          ))}
        </ul>
      </section>
      {section("sourcesTitle", "sourcesBody")}
      <Card>
        <h2 className="text-lg font-semibold text-ink">{t("trailGuide.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {(
            [
              ["/kalkulatory/km-effort-trail", "toolKmEffort"],
              ["/kalkulatory/predkosc-pionowa", "toolVertical"],
              ["/kalkulatory/czas-marszu-naismith", "toolNaismith"],
              ["/kalkulatory/tempo-na-podbiegach", "toolSlope"],
              ["/kalkulatory/korekta-trasy", "toolCourse"],
              ["/poradniki/bieganie-pod-gore", "toolHillGuide"],
              ["/poradniki/gdzie-biegac-nawierzchnie", "toolSurfaces"],
            ] as const
          ).map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {t(`trailGuide.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("trailGuide.faqTitle")}</h2>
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
