import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { CouchChallengeTool } from "@/components/calc/CouchChallengeTool";
import { WeeklySlotsTool } from "@/components/calc/WeeklySlotsTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/kalkulatory/wyzwanie-4-tygodnie";

export function generateMetadata(): Metadata {
  const title = t("calc.couchChallenge.title");
  const description = t("calc.couchChallenge.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Stan jest w hashu (#cz=…), więc canonical to zawsze adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function CouchChallengePage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.couchChallenge.title"),
      description: t("calc.couchChallenge.description"),
      url: absoluteUrl(PATH),
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      publisher: publisherJsonLd(),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.couchChallenge.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.couchChallenge.title")} lead={t("calc.couchChallenge.lead")} />
      <Card>
          <Suspense>
          <CouchChallengeTool />
        </Suspense>
      </Card>
      <Card className="print:hidden">
        <h2 id="stale-terminy" className="scroll-mt-20 text-lg font-semibold text-ink">{t("calc.couchChallenge.slots.title")}</h2>
        <p className="mb-4 max-w-prose text-md text-muted">{t("calc.couchChallenge.slots.lead")}</p>
        <WeeklySlotsTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.couchChallenge.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.couchChallenge.seoText")}</p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
