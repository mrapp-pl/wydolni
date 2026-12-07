import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { PaceGroupsTool } from "@/components/calc/PaceGroupsTool";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/grupy-tempa";

export function generateMetadata(): Metadata {
  const title = t("calc.paceGroups.title");
  const description = t("calc.paceGroups.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function PaceGroupsPage() {
  const faq = toolFaq("paceGroups");
  const graph = [
    webApplicationJsonLd({ name: t("calc.paceGroups.title"), description: t("calc.paceGroups.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.paceGroups.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.paceGroups.title")} lead={t("calc.paceGroups.lead")} />
      <Card>
        <PaceGroupsTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <SectionTitle size="lg">{t("calc.paceGroups.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.paceGroups.seoText")}</p>
        <p className="text-md text-ink">
          <Link href="/narzedzia/trening-grupowy" className="underline">{t("calc.groupSession.title")}</Link>
          {" · "}
          <Link href="/narzedzia/konspekt-zajec" className="underline">{t("calc.outline.breadcrumb")}</Link>
        </p>
      </section>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
