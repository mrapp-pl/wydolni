import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { TurnaroundTool } from "@/components/calc/TurnaroundTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/zawrotka";

export function generateMetadata(): Metadata {
  const title = t("calc.turnaround.title");
  const description = t("calc.turnaround.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function TurnaroundPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.turnaround.q${n}`), a: t(`calc.turnaround.a${n}`) }));
  const graph = [
    webApplicationJsonLd({ name: t("calc.turnaround.title"), description: t("calc.turnaround.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.turnaround.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.turnaround.title")} lead={t("calc.turnaround.lead")} />
      <Card>
        <TurnaroundTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{t("calc.turnaround.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.turnaround.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{t("calc.turnaround.faqTitle")}</SectionTitle>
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
