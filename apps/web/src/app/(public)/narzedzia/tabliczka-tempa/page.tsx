import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { PaceBandFallback } from "@/components/calc/ToolFallbacks";
import { PaceBandTool } from "@/components/calc/PaceBandTool";
import { TOOL_SPACE } from "@/components/calc/ToolSpace";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/tabliczka-tempa";

export function generateMetadata(): Metadata {
  const title = t("calc.paceBand.title");
  const description = t("calc.paceBand.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function PaceBandPage() {
  const faq = toolFaq("paceBand");
  const graph = [
    webApplicationJsonLd({ name: t("calc.paceBand.title"), description: t("calc.paceBand.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.paceBand.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.paceBand.title")} lead={t("calc.paceBand.lead")} />
      <Card>
        <Suspense
          fallback={
            <div className={TOOL_SPACE.paceBand}>
              <PaceBandFallback />
            </div>
          }
        >
          <PaceBandTool
            imageTexts={{ button: tc("calc.paceBandImage.button"), done: tc("calc.paceBandImage.done"), error: tc("calc.paceBandImage.error") }}
          />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <SectionTitle size="lg">{t("calc.paceBand.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.paceBand.seoText")}</p>
      </section>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
