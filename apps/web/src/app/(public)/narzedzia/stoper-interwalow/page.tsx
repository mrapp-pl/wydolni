import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { IntervalTimer } from "@/components/calc/IntervalTimer";
import { IntervalTimerFallback } from "@/components/calc/ToolFallbacks";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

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
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function IntervalTimerPage() {
  const faq = toolFaq("intervalTimer");
  const graph = [
    webApplicationJsonLd({ name: t("calc.intervalTimer.title"), description: t("calc.intervalTimer.description"), path: PATH }),
    faqJsonLd(faq),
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
        <SectionTitle size="lg">{t("calc.intervalTimer.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.intervalTimer.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/czasy-odcinkow" className="underline">{t("calc.intervalTimer.intervalLink")}</Link>
        </p>
      </section>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
