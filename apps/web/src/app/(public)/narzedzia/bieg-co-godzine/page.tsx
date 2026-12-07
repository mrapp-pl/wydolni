import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { BackyardTool } from "@/components/calc/BackyardTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/bieg-co-godzine";

export function generateMetadata(): Metadata {
  const title = t("calc.backyard.title");
  const description = t("calc.backyard.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function BackyardPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.backyard.q${n}`), a: t(`calc.backyard.a${n}`) }));
  const graph = [
    webApplicationJsonLd({ name: t("calc.backyard.title"), description: t("calc.backyard.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.backyard.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.backyard.title")} lead={t("calc.backyard.lead")} />
      <Card>
        <BackyardTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{t("calc.backyard.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.backyard.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{t("calc.backyard.faqTitle")}</SectionTitle>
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
