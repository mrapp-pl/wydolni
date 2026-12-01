import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { CALCULATORS, type CalcId } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { FreeNote } from "@/components/site/FreeNote";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";

const PATH = "/kalkulatory/trail";
const TITLE = t("calc.trailHub.title");
const DESCRIPTION = t("calc.trailHub.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

/** Kalkulatory górskie w kolejności „od trasy do tempa”; nazwy i adresy z rejestru, opisy z tekstów huba. */
export const TRAIL_TOOLS = ["kmEffort", "cutoff", "aidSplits", "verticalSpeed", "slopePace", "naismith", "treadmill"] as const satisfies readonly CalcId[];

const slugOf = (id: CalcId) => CALCULATORS.find((c) => c.id === id)?.slug ?? "";

export default function TrailHubPage() {
  const graph = [
    {
      "@type": "CollectionPage",
      name: t("calc.trailHub.name"),
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      mainEntity: {
        "@type": "ItemList",
        itemListElement: TRAIL_TOOLS.map((id, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t(`calc.calculators.${id}.name`),
          url: absoluteUrl(`/kalkulatory/${slugOf(id)}`),
        })),
      },
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.trailHub.name"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.trailHub.name")} lead={t("calc.trailHub.lead")} />
      <FreeNote />
      <section className="max-w-prose">
        <h2 className="text-lg font-semibold text-ink">{t("calc.trailHub.startHeading")}</h2>
        <p className="mt-1 text-md text-ink">{t("calc.trailHub.startText")}</p>
      </section>
      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("calc.trailHub.toolsHeading")}</h2>
        <ul className="flex flex-col gap-3">
          {TRAIL_TOOLS.map((id) => (
            <li key={id}>
              <Card as="div" className={CARD_LINKED}>
                <h3 className="text-md font-semibold text-ink">
                  <Link href={`/kalkulatory/${slugOf(id)}`} className={CARD_LINK}>
                    {t(`calc.calculators.${id}.name`)}
                  </Link>
                </h3>
                <p className="mt-1 text-md text-ink">{t(`calc.trailHub.${id}`)}</p>
              </Card>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{t("calc.trailHub.caveat")}</p>
      </section>
      <section className="max-w-prose">
        <h2 className="text-lg font-semibold text-ink">{t("calc.trailHub.moreHeading")}</h2>
        <ul className="mt-1 list-disc pl-5 text-md">
          <li>
            <Link href="/poradniki/trasa-biegu-gorskiego" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
              {t("calc.trailHub.guide")}
            </Link>
          </li>
          <li>
            <Link href="/slownik" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
              {t("calc.trailHub.glossary")}
            </Link>
          </li>
          <li>
            <Link href="/kalkulatory" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
              {t("calc.index.title")}
            </Link>
          </li>
        </ul>
      </section>
      <CalcSuggestLink />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
