import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { RelayTool } from "@/components/calc/RelayTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/sztafeta";

export function generateMetadata(): Metadata {
  const title = t("calc.relay.title");
  const description = t("calc.relay.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function RelayPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.relay.q${n}`), a: t(`calc.relay.a${n}`) }));
  const graph = [
    webApplicationJsonLd({ name: t("calc.relay.title"), description: t("calc.relay.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.relay.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.relay.title")} lead={t("calc.relay.lead")} />
      <Card>
        <RelayTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{t("calc.relay.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.relay.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{t("calc.relay.faqTitle")}</SectionTitle>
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
