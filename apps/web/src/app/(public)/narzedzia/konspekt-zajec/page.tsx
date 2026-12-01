import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { OutlineTool } from "@/components/calc/OutlineTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { ToolSpace } from "@/components/calc/ToolSpace";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/konspekt-zajec";

export function generateMetadata(): Metadata {
  const title = t("calc.outline.title");
  const description = t("calc.outline.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function OutlinePage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.outline.title"),
      description: t("calc.outline.description"),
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
      { name: t("calc.outline.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.outline.title")} lead={t("calc.outline.lead")} />
      <Card>
          <Suspense
          fallback={
            <ToolSpace size="outline" />
          }
        >
          <OutlineTool />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.outline.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.outline.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/trening-grupowy" className="inline-flex min-h-10 items-center underline pointer-coarse:min-h-11">{t("calc.groupSession.title")}</Link>
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
