import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { RaceWeekTool } from "@/components/calc/RaceWeekTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/tydzien-startu";

export function generateMetadata(): Metadata {
  const title = t("calc.raceWeek.title");
  const description = t("calc.raceWeek.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function RaceWeekPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`calc.raceWeek.q${n}`), a: t(`calc.raceWeek.a${n}`) }));
  const graph = [
    webApplicationJsonLd({ name: t("calc.raceWeek.title"), description: t("calc.raceWeek.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.raceWeek.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.raceWeek.title")} lead={t("calc.raceWeek.lead")} />
      <Card>
        <RaceWeekTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{t("calc.raceWeek.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.raceWeek.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{t("calc.raceWeek.faqTitle")}</SectionTitle>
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
