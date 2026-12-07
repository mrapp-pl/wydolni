import type { Metadata } from "next";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { recoveryAfterRace } from "@wydolni/core/generator";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, jsonLdHtml } from "@/components/calc/seo";
import { faqJsonLd, type FaqItem } from "@/components/calc/faq";
import { ResultTable } from "@/components/calc/results";
import { Card } from "@/components/ui/Card";
import { relatedForGuide } from "@wydolni/core/related-content";
import { ArticleLayout, articleCrumbs } from "@/components/article/ArticleLayout";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/poradniki/regeneracja-po-zawodach";

/** Daty (RRRR-MM-DD) z historii gita — do JSON-LD i OG; MODIFIED aktualizuj przy zmianie tekstu. */
export const PUBLISHED = "2026-11-30";
export const MODIFIED = "2026-11-30";

export const metadata: Metadata = {
  title: t("recovery.title"),
  description: t("recovery.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: {
    title: t("recovery.title"),
    description: t("recovery.description"),
    url: absoluteUrl(PATH),
    locale: "pl_PL",
    type: "article",
    publishedTime: PUBLISHED,
    modifiedTime: MODIFIED,
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({
  q: t(`recovery.faq.q${n}`),
  a: t(`recovery.faq.a${n}`),
}));

const ROWS = [
  { label: "distance10k", km: DISTANCE_KM["10k"] },
  { label: "distanceHalf", km: DISTANCE_KM.hm },
  { label: "distanceMarathon", km: DISTANCE_KM.marathon },
] as const;

export default function RecoveryGuidePage() {
  const graph = [
    articleJsonLd({
      headline: t("recovery.title"),
      description: t("recovery.description"),
      path: PATH,
      datePublished: PUBLISHED,
      dateModified: MODIFIED,
    }),
    faqJsonLd(FAQ),
    breadcrumbJsonLd(articleCrumbs(t("recovery.name"), PATH)),
  ];

  return (
    <>
      <ArticleLayout
        related={relatedForGuide("regeneracja-po-zawodach")}
        title={t("recovery.name")}
        path={PATH}
        lead={t("recovery.lead")}
        modified={MODIFIED}
        disclaimer={t("recovery.disclaimer")}
        links={(
          [
            ["/kalkulatory/taper-przed-startem", "toolTaper"],
            ["/kalkulatory/prognoza-wyniku", "toolPredict"],
            ["/poradniki/tapering-przed-maratonem", "toolGuideTaper"],
          ] as const
        ).map(([href, key]) => ({ href, label: t(`recovery.${key}`) }))}
        faq={{ title: t("recovery.faqTitle"), items: FAQ }}
      >
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{t("recovery.gapTitle")}</SectionTitle>
          <p className="text-md text-ink">{t("recovery.gapBody")}</p>
        </section>
        <Card>
          <ResultTable
            caption={t("recovery.gapCaption")}
            columns={[{ label: t("recovery.colDistance") }, { label: t("recovery.colGap"), numeric: true }]}
            rows={ROWS.map((r) => {
              const gap = recoveryAfterRace(r.km);
              return [t(`recovery.${r.label}`), t("recovery.days", { min: gap.min, max: gap.max })];
            })}
          />
        </Card>
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{t("recovery.returnTitle")}</SectionTitle>
          <p className="text-md text-ink">{t("recovery.returnBody")}</p>
        </section>
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{t("recovery.pointsTitle")}</SectionTitle>
          <ul className="list-disc pl-5 text-md text-ink">
            {([1, 2, 3] as const).map((n) => (
              <li key={n}>{t(`recovery.points.p${n}`)}</li>
            ))}
          </ul>
        </section>
        <section className="flex max-w-prose flex-col gap-2">
          <SectionTitle size="lg">{t("recovery.sourcesTitle")}</SectionTitle>
          <p className="text-md text-ink">{t("recovery.sourcesBody")}</p>
        </section>
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
