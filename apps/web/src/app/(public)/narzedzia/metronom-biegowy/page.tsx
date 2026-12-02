import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Metronome } from "@/components/calc/Metronome";
import { MetronomeFallback } from "@/components/calc/ToolFallbacks";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/metronom-biegowy";

export function generateMetadata(): Metadata {
  const title = t("calc.metronome.title");
  const description = t("calc.metronome.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametr (?bpm=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function MetronomePage() {
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.metronome.title"),
      description: t("calc.metronome.description"),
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
      { name: t("calc.metronome.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.metronome.title")} lead={t("calc.metronome.lead")} />
      <Card>
        <Suspense fallback={<MetronomeFallback />}>
          <Metronome />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <h2 className="text-lg font-semibold text-ink">{t("calc.metronome.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.metronome.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/kalkulatory/kadencja-dlugosc-kroku" className="inline-flex min-h-10 items-center underline pointer-coarse:min-h-11">{t("calc.metronome.cadenceLink")}</Link>
        </p>
        <p className="text-md text-ink">
          <Link href="/slownik" className="inline-flex min-h-10 items-center underline pointer-coarse:min-h-11">{t("calc.metronome.glossaryLink")}</Link>
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
