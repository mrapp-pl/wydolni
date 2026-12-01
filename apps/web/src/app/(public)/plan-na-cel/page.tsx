import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { GoalPlanTool } from "@/components/calc/GoalPlanTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { ToolSpace } from "@/components/calc/ToolSpace";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/plan-na-cel";

export function generateMetadata(): Metadata {
  const title = t("plany.goal.title");
  const description = t("plany.goal.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function GoalPlanPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("plany.goal.title"),
      description: t("plany.goal.description"),
      url: absoluteUrl(PATH),
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      publisher: publisherJsonLd(),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("plany.goal.breadcrumb"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("plany.goal.h1")} lead={t("plany.goal.lead")} />
      <Card>
        <Suspense fallback={<ToolSpace size="goalPlan" />}>
          <GoalPlanTool />
        </Suspense>
      </Card>
      <HealthDisclaimer kind="general" />
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("plany.goal.explainHeading")}</h2>
        <p className="text-md text-ink">{t("plany.goal.explainText")}</p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
