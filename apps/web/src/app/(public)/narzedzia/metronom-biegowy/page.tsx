import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Metronome } from "@/components/calc/Metronome";
import { MetronomeFallback } from "@/components/calc/ToolFallbacks";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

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
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function MetronomePage() {
  const faq = toolFaq("metronome");
  const graph = [
    webApplicationJsonLd({ name: t("calc.metronome.title"), description: t("calc.metronome.description"), path: PATH }),
    faqJsonLd(faq),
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
        <SectionTitle size="lg">{t("calc.metronome.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.metronome.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/kalkulatory/kadencja-dlugosc-kroku" className="inline-flex min-h-10 items-center underline pointer-coarse:min-h-11">{t("calc.metronome.cadenceLink")}</Link>
        </p>
        <p className="text-md text-ink">
          <Link href="/slownik" className="inline-flex min-h-10 items-center underline pointer-coarse:min-h-11">{t("calc.metronome.glossaryLink")}</Link>
        </p>
      </section>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
