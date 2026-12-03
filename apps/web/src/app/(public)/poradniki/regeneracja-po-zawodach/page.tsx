import type { Metadata } from "next";
import Link from "next/link";
import { DISTANCE_KM } from "@wydolni/core/paces";
import { recoveryAfterRace } from "@wydolni/core/generator";
import { t } from "@wydolni/ui-tokens/i18n";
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
    images: [OG_IMAGE],
  },
};

const FAQ: FaqItem[] = ([1, 2, 3] as const).map((n) => ({ q: t(`recovery.faq.q${n}`), a: t(`recovery.faq.a${n}`) }));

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
    breadcrumbJsonLd([
      { name: t("recovery.home"), path: "/" },
      { name: t("recovery.name"), path: PATH },
    ]),
  ];

  return (
    <>
      <PageHeader title={t("recovery.name")} lead={t("recovery.lead")} />
      <RelatedContent refs={relatedForGuide("regeneracja-po-zawodach")} />
      <UpdatedOn date={MODIFIED} />
      <FreeNote />
      <GuideNote>{t("recovery.disclaimer")}</GuideNote>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("recovery.gapTitle")}</h2>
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
        <h2 className="text-lg font-semibold text-ink">{t("recovery.returnTitle")}</h2>
        <p className="text-md text-ink">{t("recovery.returnBody")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("recovery.pointsTitle")}</h2>
        <ul className="list-disc pl-5 text-md text-ink">
          {([1, 2, 3] as const).map((n) => (
            <li key={n}>{t(`recovery.points.p${n}`)}</li>
          ))}
        </ul>
      </section>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("recovery.sourcesTitle")}</h2>
        <p className="text-md text-ink">{t("recovery.sourcesBody")}</p>
      </section>
      <Card>
        <h2 className="text-lg font-semibold text-ink">{t("recovery.toolsTitle")}</h2>
        <ul className="mt-2 flex flex-col">
          {(
            [
              ["/kalkulatory/taper-przed-startem", "toolTaper"],
              ["/kalkulatory/prognoza-wyniku", "toolPredict"],
              ["/poradniki/tapering-przed-maratonem", "toolGuideTaper"],
            ] as const
          ).map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {t(`recovery.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("recovery.faqTitle")}</h2>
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
