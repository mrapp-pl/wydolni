import type { Metadata } from "next";
import Link from "next/link";
import { BASE_PLAN_PAGES, PLAN_VARIANTS } from "@wydolni/core/plan-page";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { planText } from "@/lib/plan-text";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { Card } from "@/components/ui/Card";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";

/** Poradniki linkowane z huba planów (adres, klucz tekstu). */
const GUIDE_LINKS = [
  ["/poradniki/ile-tygodni-przygotowan", "plany.hub.weeksGuide"],
  ["/poradniki/dlugie-wybieganie", "plany.hub.longRunGuide"],
  ["/poradniki/tapering-przed-maratonem", "plany.hub.guideTaper"],
  ["/poradniki/regeneracja-po-zawodach", "plany.hub.guideRecovery"],
] as const;

/** „Zacznij tutaj”: adres, nagłówek, opis (klucze tekstów). */
const START_CARDS = [
  ["/plan-na-cel", "plany.hub.goalHeading", "plany.hub.goalText"],
  ["/postanowienie", "plany.hub.resolutionHeading", "plany.hub.resolutionText"],
  ["/plany/powrot-po-przerwie", "plany.hub.breakHeading", "plany.hub.breakText"],
  ["/plany/marszobieg-z-wozkiem", "plany.hub.strollerHeading", "plany.hub.strollerText"],
] as const;

const title = t("plany.hub.title");
const description = t("plany.hub.description");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: absoluteUrl("/plany") },
  openGraph: { title, description, url: absoluteUrl("/plany"), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function PlanyHubPage() {
  const plans = BASE_PLAN_PAGES.map((p) => ({
    path: `/plany/${p.slug}`,
    name: planText(p.slug, "h1"),
    lead: tp("plany.hub.planLead", p.weeks),
  }));
  const variants = PLAN_VARIANTS.map((p) => ({ path: `/plany/${p.slug}`, name: planText(p.slug, "h1") }));
  const graph = [
    { "@type": "CollectionPage", name: title, description, url: absoluteUrl("/plany"), inLanguage: "pl-PL", isAccessibleForFree: true, publisher: publisherJsonLd() },
    {
      "@type": "ItemList",
      itemListElement: [...plans, ...variants].map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: absoluteUrl(p.path) })),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("plany.crumb"), path: "/plany" },
    ]),
  ];
  return (
    <>
      <PageHeader decor title={t("plany.hub.h1")} lead={t("plany.hub.lead")} />
      <FreeNote />
      <section aria-labelledby="plany-start" className="flex flex-col gap-3">
        <h2 id="plany-start" className="text-lg font-semibold text-ink">{t("plany.hub.startHere")}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {START_CARDS.map(([href, heading, text]) => (
            <li key={href}>
              <Card as="div" className={`flex h-full flex-col gap-1 ${CARD_LINKED}`}>
                <h3 className="text-md font-semibold text-ink">
                  <Link href={href} className={CARD_LINK}>{t(heading)}</Link>
                </h3>
                <p className="text-sm text-muted">{t(text)}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="plany-examples" className="flex flex-col gap-3">
        <h2 id="plany-examples" className="text-lg font-semibold text-ink">{t("plany.hub.samplePlans")}</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {plans.map((p) => (
            <li key={p.path}>
              <Card as="div" className={`flex h-full flex-col gap-1 ${CARD_LINKED}`}>
                <h3 className="text-md font-semibold text-ink">
                  <Link href={p.path} className={CARD_LINK}>{p.name}</Link>
                </h3>
                <p className="text-sm text-muted">{p.lead}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      <details className="rounded-card border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-md font-semibold text-ink">{tc("plans.variants.hubHeading")}</summary>
        <ul className="flex flex-col px-4 pb-2">
          {variants.map((v) => (
            <li key={v.path}>
              <Link href={v.path} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{v.name}</Link>
            </li>
          ))}
        </ul>
      </details>
      <details className="rounded-card border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-md font-semibold text-ink">{t("plany.hub.guidesHeading")}</summary>
        <ul className="flex flex-col px-4 pb-2">
          {GUIDE_LINKS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{t(key)}</Link>
            </li>
          ))}
        </ul>
      </details>
      <HealthDisclaimer kind="general" />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
