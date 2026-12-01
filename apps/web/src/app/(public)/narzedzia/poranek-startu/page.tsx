import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { RaceMorningTool } from "@/components/calc/RaceMorningTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/poranek-startu";

export function generateMetadata(): Metadata {
  const title = t("calc.raceMorning.title");
  const description = t("calc.raceMorning.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function RaceMorningPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.raceMorning.q${n}`), a: t(`calc.raceMorning.a${n}`) }));
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.raceMorning.title"),
      description: t("calc.raceMorning.description"),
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
      { name: t("calc.raceMorning.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.raceMorning.title")} lead={t("calc.raceMorning.lead")} />
      <Card>
        <RaceMorningTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("calc.raceMorning.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.raceMorning.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("calc.raceMorning.faqTitle")}</h2>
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
