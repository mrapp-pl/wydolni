import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { NegativeSplitTool } from "@/components/calc/NegativeSplitTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/negative-split";

export function generateMetadata(): Metadata {
  const title = t("calc.negativeSplit.title");
  const description = t("calc.negativeSplit.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function NegativeSplitPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.negativeSplit.q${n}`), a: t(`calc.negativeSplit.a${n}`) }));
  const graph = [
    webApplicationJsonLd({ name: t("calc.negativeSplit.title"), description: t("calc.negativeSplit.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.negativeSplit.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.negativeSplit.title")} lead={t("calc.negativeSplit.lead")} />
      <Card>
        <NegativeSplitTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{t("calc.negativeSplit.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.negativeSplit.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{t("calc.negativeSplit.faqTitle")}</SectionTitle>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
