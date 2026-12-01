import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { IntervalTimer } from "@/components/calc/IntervalTimer";
import { IntervalTimerFallback } from "@/components/calc/ToolFallbacks";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/stoper-interwalow";

export function generateMetadata(): Metadata {
  const title = t("calc.intervalTimer.title");
  const description = t("calc.intervalTimer.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function IntervalTimerPage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.intervalTimer.title"),
      description: t("calc.intervalTimer.description"),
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
      { name: t("calc.intervalTimer.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.intervalTimer.title")} lead={t("calc.intervalTimer.lead")} />
      <Card>
          <Suspense fallback={<IntervalTimerFallback />}>
          <IntervalTimer />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.intervalTimer.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.intervalTimer.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/czasy-odcinkow" className="underline">{t("calc.intervalTimer.intervalLink")}</Link>
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
