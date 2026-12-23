import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { ResolutionTool } from "@/components/calc/ResolutionTool";
import { ToolSpace } from "@/components/calc/ToolSpace";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, webApplicationJsonLd } from "@/components/calc/seo";
import { NextStepCard } from "@/components/article/NextStepCard";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { ListLink } from "@/components/ui/ListLink";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/postanowienie";

export function generateMetadata(): Metadata {
  const title = t("plany.resolution.title");
  const description = t("plany.resolution.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?km=…&cel=…&do=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function ResolutionPage() {
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("plany.resolution.breadcrumb"), path: PATH },
  ];
  const graph = [
    webApplicationJsonLd({ name: t("plany.resolution.title"), description: t("plany.resolution.description"), path: PATH }),
    breadcrumbJsonLd(crumbs),
  ];
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("plany.resolution.title")} lead={t("plany.resolution.lead")} />
      <Card>
        <Suspense fallback={<ToolSpace size="resolution" />}>
          <ResolutionTool messages={pickMessages(["plany.resolution"])} />
        </Suspense>
      </Card>
      <NextStepCard href="/kalkulatory/wyzwanie-miesieczne" label={t("plany.resolution.moreMonth")} />
      <Disclosure summary={t("plany.resolution.moreTitle")}>
        <ul className="flex flex-col gap-3">
          <li>
            <ListLink href="/poradniki/jak-zaczac-biegac">{t("plany.resolution.moreGuide")}</ListLink>
          </li>
          <li>
            <ListLink href="/starty/noworoczne">{t("plany.resolution.moreNewYearRaces")}</ListLink>
          </li>
        </ul>
      </Disclosure>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
