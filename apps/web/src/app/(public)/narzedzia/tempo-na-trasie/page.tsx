import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { RoutePacingTool } from "@/components/calc/RoutePacingTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/tempo-na-trasie";

export function generateMetadata(): Metadata {
  const title = t("calc.routePacing.title");
  const description = t("calc.routePacing.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function RoutePacingPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.routePacing.q${n}`), a: t(`calc.routePacing.a${n}`) }));
  const graph = [
    {
      "@type": "WebApplication",
      name: t("calc.routePacing.title"),
      description: t("calc.routePacing.description"),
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
      { name: t("calc.routePacing.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.routePacing.title")} lead={t("calc.routePacing.lead")} />
      <Card>
        <RoutePacingTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("calc.routePacing.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.routePacing.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("calc.routePacing.faqTitle")}</h2>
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
