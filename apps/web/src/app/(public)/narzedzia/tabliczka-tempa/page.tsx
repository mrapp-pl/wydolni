import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { PaceBandFallback } from "@/components/calc/ToolFallbacks";
import { PaceBandTool } from "@/components/calc/PaceBandTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/tabliczka-tempa";

export function generateMetadata(): Metadata {
  const title = t("calc.paceBand.title");
  const description = t("calc.paceBand.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function PaceBandPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.paceBand.title"),
      description: t("calc.paceBand.description"),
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
      { name: t("calc.paceBand.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.paceBand.title")} lead={t("calc.paceBand.lead")} />
      <Card>
        <Suspense fallback={<PaceBandFallback />}>
          <PaceBandTool />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.paceBand.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.paceBand.seoText")}</p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
