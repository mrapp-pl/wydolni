import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { StartBagFromUrl, StartBagTool } from "@/components/calc/StartBagTool";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/torba-startowa";

export function generateMetadata(): Metadata {
  const title = t("calc.startBag.title");
  const description = t("calc.startBag.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function StartBagPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.startBag.title"),
      description: t("calc.startBag.description"),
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
      { name: t("calc.startBag.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.startBag.title")} lead={t("calc.startBag.lead")} />
      <Card>
        <Suspense fallback={<StartBagTool />}>
          <StartBagFromUrl />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.startBag.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.startBag.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/karta-startu" className="font-semibold text-accent underline underline-offset-2">
            {t("calc.startBag.cardLink")}
          </Link>
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
