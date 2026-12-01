import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { RunWalkDayTool } from "@/components/calc/RunWalkDayTool";
import { RunWalkDayFallback } from "@/components/calc/ToolFallbacks";
import { RunWalkTimer } from "@/components/calc/RunWalkTimer";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { TOOL_SPACE, ToolSpace } from "@/components/calc/ToolSpace";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/marszobieg";

export function generateMetadata(): Metadata {
  const title = t("calc.runWalkDay.title");
  const description = t("calc.runWalkDay.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function RunWalkDayPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.runWalkDay.title"),
      description: t("calc.runWalkDay.description"),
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
      { name: t("calc.runWalkDay.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.runWalkDay.title")} lead={t("calc.runWalkDay.lead")} />
      <Card>
        <Suspense
          fallback={
            <div className={TOOL_SPACE.runWalkDay}>
              <RunWalkDayFallback />
            </div>
          }
        >
          <RunWalkDayTool />
        </Suspense>
      </Card>
      <Card>
        <Suspense fallback={<ToolSpace size="runWalkTimer" />}>
          <RunWalkTimer />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.runWalkDay.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.runWalkDay.seoText")}</p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
