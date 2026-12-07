import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { IntervalTimesFallback } from "@/components/calc/ToolFallbacks";
import { IntervalTimesTool } from "@/components/calc/IntervalTimesTool";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/czasy-odcinkow";

export function generateMetadata(): Metadata {
  const title = t("calc.intervalTimes.title");
  const description = t("calc.intervalTimes.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function IntervalTimesPage() {
  const faq = toolFaq("intervalTimes");
  const graph = [
    webApplicationJsonLd({ name: t("calc.intervalTimes.title"), description: t("calc.intervalTimes.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.intervalTimes.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.intervalTimes.title")} lead={t("calc.intervalTimes.lead")} />
      <Card>
          <Suspense fallback={<IntervalTimesFallback />}>
          <IntervalTimesTool />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <SectionTitle size="lg">{t("calc.intervalTimes.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.intervalTimes.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/stoper-interwalow" className="inline-flex min-h-10 items-center underline pointer-coarse:min-h-11">{t("calc.intervalTimer.timerLink")}</Link>
        </p>
      </section>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
