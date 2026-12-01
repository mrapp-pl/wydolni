import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { NegativeSplitTool } from "@/components/calc/NegativeSplitTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/negative-split";

export function generateMetadata(): Metadata {
  const title = t("calc.negativeSplit.title");
  const description = t("calc.negativeSplit.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function NegativeSplitPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.negativeSplit.q${n}`), a: t(`calc.negativeSplit.a${n}`) }));
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.negativeSplit.title"),
      description: t("calc.negativeSplit.description"),
      url: absoluteUrl(PATH),
      applicationCategory: "SportsApplication",
      operatingSystem: "Web",
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      publisher: publisherJsonLd(),
    },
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
        <h2 className="text-lg font-semibold text-ink">{t("calc.negativeSplit.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.negativeSplit.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("calc.negativeSplit.faqTitle")}</h2>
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
