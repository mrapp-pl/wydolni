import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PairGapTool } from "@/components/calc/PairGapTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/narzedzia/rozny-tempo-razem";

export function generateMetadata(): Metadata {
  const title = t("calc.pairGap.title");
  const description = t("calc.pairGap.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

export default function PairGapPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.pairGap.q${n}`), a: t(`calc.pairGap.a${n}`) }));
  const graph = [
    webApplicationJsonLd({ name: t("calc.pairGap.title"), description: t("calc.pairGap.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.pairGap.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.pairGap.title")} lead={t("calc.pairGap.lead")} />
      <Card>
        <PairGapTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <h2 className="text-lg font-semibold text-ink">{t("calc.pairGap.seoHeading")}</h2>
        <p className="text-md text-ink">{t("calc.pairGap.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("calc.pairGap.faqTitle")}</h2>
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
