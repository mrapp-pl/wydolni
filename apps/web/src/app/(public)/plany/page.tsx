import type { Metadata } from "next";
import Link from "next/link";
import { PLAN_PAGES, PUBLISHED_PLAN_SLUGS } from "@wydolni/core/plan-page";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";

/** Poradniki linkowane z huba planów (adres, klucz tekstu). */
const GUIDE_LINKS = [
  ["/poradniki/tapering-przed-maratonem", "plany.hub.guideTaper"],
  ["/poradniki/regeneracja-po-zawodach", "plany.hub.guideRecovery"],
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
  const plans = PLAN_PAGES.filter((p) => PUBLISHED_PLAN_SLUGS.includes(p.slug)).map((p) => ({
    path: `/plany/${p.slug}`,
    name: t(`plany.${p.slug}.h1` as MessageKey),
    lead: tp("plany.hub.planLead", p.weeks),
  }));
  const graph = [
    { "@type": "CollectionPage", name: title, description, url: absoluteUrl("/plany"), inLanguage: "pl-PL", isAccessibleForFree: true, publisher: publisherJsonLd() },
    {
      "@type": "ItemList",
      itemListElement: plans.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: absoluteUrl(p.path) })),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("plany.crumb"), path: "/plany" },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("plany.hub.h1")} lead={t("plany.hub.lead")} />
      <FreeNote />
      <ul className="grid gap-3 sm:grid-cols-2">
        {plans.map((p) => (
          <li key={p.path}>
            <Card as="div" className="flex h-full flex-col gap-1">
              <h2 className="text-md font-semibold text-ink">
                <Link href={p.path} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{p.name}</Link>
              </h2>
              <p className="text-sm text-muted">{p.lead}</p>
            </Card>
          </li>
        ))}
      </ul>
      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">
          <Link href="/plan-na-cel" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{t("plany.hub.goalHeading")}</Link>
        </h2>
        <p className="max-w-prose text-md text-ink">{t("plany.hub.goalText")}</p>
        <Link href="/poradniki/ile-tygodni-przygotowan" className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline underline-offset-2">
          {t("plany.hub.weeksGuide")}
        </Link>
        <Link href="/poradniki/dlugie-wybieganie" className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline underline-offset-2">
          {t("plany.hub.longRunGuide")}
        </Link>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">
          <Link href="/plany/powrot-po-przerwie" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{t("plany.hub.breakHeading")}</Link>
        </h2>
        <p className="max-w-prose text-md text-ink">{t("plany.hub.breakText")}</p>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">
          <Link href="/plany/marszobieg-z-wozkiem" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{t("plany.hub.strollerHeading")}</Link>
        </h2>
        <p className="max-w-prose text-md text-ink">{t("plany.hub.strollerText")}</p>
      </Card>
      <Card className="flex flex-col gap-1">
        <h2 className="text-md font-semibold text-ink">{t("plany.hub.guidesHeading")}</h2>
        <ul className="flex flex-col">
          {GUIDE_LINKS.map(([href, key]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{t(key)}</Link>
            </li>
          ))}
        </ul>
      </Card>
      <HealthDisclaimer kind="general" />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
