import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ResultCompareTool } from "@/components/calc/ResultCompareTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/porownanie-wynikow";

export function generateMetadata(): Metadata {
  const title = t("calc.resultCompare.title");
  const description = t("calc.resultCompare.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function ResultComparePage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.resultCompare.q${n}`), a: t(`calc.resultCompare.a${n}`) }));
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.resultCompare.title"),
      description: t("calc.resultCompare.description"),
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
      { name: t("calc.resultCompare.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.resultCompare.title")} lead={t("calc.resultCompare.lead")} />
      <Card>
        <ResultCompareTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("calc.resultCompare.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.resultCompare.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("calc.resultCompare.faqTitle")}</h2>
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
