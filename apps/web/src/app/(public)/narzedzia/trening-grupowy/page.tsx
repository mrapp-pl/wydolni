import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { GroupSessionTool } from "@/components/calc/GroupSessionTool";
import { GroupSessionFallback } from "@/components/calc/ToolFallbacks";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { TOOL_SPACE } from "@/components/calc/ToolSpace";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/trening-grupowy";

export function generateMetadata(): Metadata {
  const title = t("calc.groupSession.title");
  const description = t("calc.groupSession.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    // Parametry (?d=…&t=…) nie mnożą indeksu: canonical zawsze na adres bazowy.
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function GroupSessionPage() {
  const faq = toolFaq("groupSession");
  const graph = [
    webApplicationJsonLd({ name: t("calc.groupSession.title"), description: t("calc.groupSession.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.groupSession.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.groupSession.title")} lead={t("calc.groupSession.lead")} />
      <Card>
          <Suspense
          fallback={
            <div className={TOOL_SPACE.groupSession}>
              <GroupSessionFallback />
            </div>
          }
        >
          <GroupSessionTool />
        </Suspense>
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <SectionTitle size="lg">{t("calc.groupSession.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.groupSession.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/stoper-interwalow" className="underline">{t("calc.intervalTimer.timerLink")}</Link>
          {" · "}
          <Link href="/narzedzia/konspekt-zajec" className="underline">{t("calc.outline.breadcrumb")}</Link>
        </p>
      </section>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
