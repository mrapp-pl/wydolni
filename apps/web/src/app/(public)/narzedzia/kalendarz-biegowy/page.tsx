import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { ToolSpace } from "@/components/calc/ToolSpace";
import { YearCalendarTool } from "@/components/calc/YearCalendarTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/kalendarz-biegowy";

export function generateMetadata(): Metadata {
  const title = t("calc.yearCalendar.title");
  const description = t("calc.yearCalendar.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function YearCalendarPage() {
  const graph = [
    webApplicationJsonLd({ name: t("calc.yearCalendar.title"), description: t("calc.yearCalendar.description"), path: PATH }),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.yearCalendar.breadcrumb"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.yearCalendar.title")} lead={t("calc.yearCalendar.lead")} />
      <Card>
        {/* Rok liczymy z dzisiejszej daty w przeglądarce, więc narzędzie jest za Suspense (bez zamrożenia roku w buildzie). */}
        <Suspense fallback={<ToolSpace size="yearCalendar" />}>
          <YearCalendarTool />
        </Suspense>
      </Card>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
