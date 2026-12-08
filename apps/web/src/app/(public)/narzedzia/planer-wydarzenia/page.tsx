import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { EventPlannerTool } from "@/components/calc/EventPlannerTool";
import { faqJsonLd } from "@/components/calc/faq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/planer-wydarzenia";
const TITLE = t("clubs.planner.title");
const DESCRIPTION = t("clubs.planner.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website" },
};

export default function EventPlannerPage() {
  const faq = ([1, 2, 3] as const).map((n) => ({ q: t(`clubs.planner.q${n}`), a: t(`clubs.planner.a${n}`) }));
  const graph = [
    webApplicationJsonLd({ name: TITLE, description: DESCRIPTION, path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("clubs.name"), path: "/dla-klubow" },
      { name: t("clubs.planner.name"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("clubs.planner.name")} lead={t("clubs.planner.lead")} />
      <Card>
        <EventPlannerTool />
      </Card>
      <section className="flex max-w-prose flex-col gap-2">
        <SectionTitle size="lg">{t("clubs.planner.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("clubs.planner.seoText")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{t("clubs.planner.faqTitle")}</SectionTitle>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <p className="max-w-prose text-md text-ink">
        <Link href="/poradniki/sztafeta-jak-zorganizowac" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("clubs.planner.relayLink")}
        </Link>
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/dla-klubow" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("clubs.kit.back")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
