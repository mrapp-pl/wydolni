import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { RunWalkDayTool } from "@/components/calc/RunWalkDayTool";
import { RunWalkDayFallback } from "@/components/calc/ToolFallbacks";
import { RunWalkTimer } from "@/components/calc/RunWalkTimer";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { TOOL_SPACE, ToolSpace } from "@/components/calc/ToolSpace";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/marszobieg";

export function generateMetadata(): Metadata {
  const title = t("calc.runWalkDay.title");
  const description = t("calc.runWalkDay.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function RunWalkDayPage() {
  const faq = toolFaq("runWalk");
  const graph = [
    webApplicationJsonLd({ name: t("calc.runWalkDay.title"), description: t("calc.runWalkDay.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.runWalkDay.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.runWalkDay.title")} lead={t("calc.runWalkDay.lead")} />
      <Card>
        <Suspense
          fallback={
            <div className={TOOL_SPACE.runWalkDay}>
              <RunWalkDayFallback />
            </div>
          }
        >
          <RunWalkDayTool />
        </Suspense>
      </Card>
      <Card>
        <Suspense fallback={<ToolSpace size="runWalkTimer" />}>
          <RunWalkTimer />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <SectionTitle size="lg">{t("calc.runWalkDay.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.runWalkDay.seoText")}</p>
      </section>
      <Link href="/plany/marszobieg-z-wozkiem" className="inline-flex min-h-11 items-center font-semibold text-accent underline print:hidden">
        {t("calc.runWalkDay.strollerLink")}
      </Link>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
