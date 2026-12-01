import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { ResolutionTool } from "@/components/calc/ResolutionTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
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
  const graph = [
    {
      "@type": "WebApplication",
      name: t("plany.resolution.title"),
      description: t("plany.resolution.description"),
      url: absoluteUrl(PATH),
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      publisher: publisherJsonLd(),
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("plany.resolution.breadcrumb"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("plany.resolution.title")} lead={t("plany.resolution.lead")} />
      <Card>
        <Suspense>
          <ResolutionTool messages={pickMessages(["plany.resolution"])} />
        </Suspense>
      </Card>
      <section aria-labelledby="resolution-more" className="flex flex-col gap-2">
        <h2 id="resolution-more" className="text-md font-semibold text-ink">
          {t("plany.resolution.moreTitle")}
        </h2>
        <ul className="flex flex-wrap gap-2">
          <li>
            <Link href="/poradniki/jak-zaczac-biegac" className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
              {t("plany.resolution.moreGuide")}
            </Link>
          </li>
          <li>
            <Link href="/kalkulatory/wyzwanie-miesieczne" className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
              {t("plany.resolution.moreMonth")}
            </Link>
          </li>
          <li>
            <Link href="/starty/noworoczne" className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
              {t("plany.resolution.moreNewYearRaces")}
            </Link>
          </li>
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
