import type { Metadata } from "next";
import Link from "next/link";
import { DAYLIGHT_CITIES, DAYLIGHT_TABLE_YEAR, daylightMonthRows, formatClockMinutes, formatDayLength } from "@wydolni/core/daylight";
import { t } from "@wydolni/ui-tokens/i18n";
import { ResultTable } from "@/components/calc/results";
import { toolFaq, faqJsonLd } from "@/components/calc/faq";
import { ToolFaq } from "@/components/calc/ToolFaq";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, webApplicationJsonLd } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/narzedzia/swiatlo-dnia";
const LINK = "inline-flex min-h-10 items-center font-semibold text-accent underline underline-offset-2 pointer-coarse:min-h-11";

export function generateMetadata(): Metadata {
  const title = t("calc.daylightTable.title");
  const description = t("calc.daylightTable.description");
  const url = absoluteUrl(PATH);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website" },
  };
}

export default function DaylightTablePage() {
  const faq = toolFaq("daylightTable");
  const graph = [
    webApplicationJsonLd({ name: t("calc.daylightTable.title"), description: t("calc.daylightTable.description"), path: PATH }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name: t("calc.daylightTable.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("calc.daylightTable.title")} lead={t("calc.daylightTable.lead")} />
      <nav aria-label={t("calc.daylightTable.jump")} className="flex flex-wrap gap-x-4 gap-y-1">
        {DAYLIGHT_CITIES.map((c) => (
          <a key={c.id} href={`#${c.id}`} className={LINK}>
            {c.name}
          </a>
        ))}
      </nav>
      {DAYLIGHT_CITIES.map((c) => (
        <Card key={c.id}>
          <section id={c.id} aria-labelledby={`${c.id}-h`} className="flex scroll-mt-20 flex-col gap-3">
            <h2 id={`${c.id}-h`} className="text-lg font-semibold text-ink">
              {t("calc.daylightTable.citySection", { city: c.name })}
            </h2>
            <ResultTable
              caption={t("calc.daylightTable.tableCaption", { city: c.name, year: DAYLIGHT_TABLE_YEAR })}
              columns={[
                { label: t("calc.daylightTable.colMonth") },
                { label: t("calc.daylightTable.colSunrise"), numeric: true },
                { label: t("calc.daylightTable.colSunset"), numeric: true },
                { label: t("calc.daylightTable.colDusk"), numeric: true, wideOnly: true },
                { label: t("calc.daylightTable.colLength"), numeric: true, wideOnly: true },
              ]}
              rows={daylightMonthRows(c.id).map((r, i) => [
                t(`calc.daylightTable.months.m${(i + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}`),
                formatClockMinutes(r.sunrise),
                formatClockMinutes(r.sunset),
                formatClockMinutes(r.civilDusk),
                formatDayLength(r.dayLengthMin),
              ])}
            />
          </section>
        </Card>
      ))}
      <section className="flex max-w-prose flex-col gap-2 print:hidden">
        <SectionTitle size="lg">{t("calc.daylightTable.seoHeading")}</SectionTitle>
        <p className="text-md text-ink">{t("calc.daylightTable.seoText", { year: DAYLIGHT_TABLE_YEAR })}</p>
        <p className="text-sm text-muted">{t("calc.daylightTable.note")}</p>
        <p className="flex flex-wrap gap-x-4">
          <Link href="/kalkulatory/swiatlo-dzienne-bieg" className={LINK}>
            {t("calc.daylightTable.calcCta")}
          </Link>
          <Link href="/poradniki/bieganie-po-zmroku" className={LINK}>
            {t("calc.daylightTable.guideCta")}
          </Link>
        </p>
      </section>
      <ToolFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
