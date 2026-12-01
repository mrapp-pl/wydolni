import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { StartCardTool } from "@/components/calc/StartCardTool";
import { StartCardFallback } from "@/components/calc/ToolFallbacks";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { TOOL_SPACE } from "@/components/calc/ToolSpace";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/karta-startu";

export function generateMetadata(): Metadata {
  const title = t("calc.startCard.title");
  const description = t("calc.startCard.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function StartCardPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.startCard.title"),
      description: t("calc.startCard.description"),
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
      { name: t("calc.startCard.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.startCard.title")} lead={t("calc.startCard.lead")} />
      <Card>
          <Suspense
          fallback={
            <div className={TOOL_SPACE.startCard}>
              <StartCardFallback />
            </div>
          }
        >
          <StartCardTool />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.startCard.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.startCard.seoText")}</p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
