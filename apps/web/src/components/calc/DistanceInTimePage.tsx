import type { Metadata } from "next";
import Link from "next/link";
import { DISTANCE_IN_TIME_MINUTES, distanceInTimeRows, distanceInTimeSlug, distanceInTimeTsv } from "@wydolni/core/pace-table";
import { formatDistance } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SectionTitle } from "@/components/ui/SectionTitle";

type Minutes = (typeof DISTANCE_IN_TIME_MINUTES)[number];

const pathOf = (minutes: Minutes) => `/tabela-tempa/${distanceInTimeSlug(minutes)}`;

export function distanceInTimeMetadata(minutes: Minutes): Metadata {
  const title = tc("calc.paceTable.distanceInTime.title", { minutes });
  const description = tc("calc.paceTable.distanceInTime.description", { minutes });
  const url = absoluteUrl(pathOf(minutes));
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "website", images: [OG_IMAGE] },
  };
}

/** Wspólny widok stron „ile km w 30 / 45 / 60 minut”: tabela tempo → dystans, FAQ i linki. */
export function DistanceInTimePage({ minutes }: { minutes: Minutes }) {
  const k = (field: string, params?: Record<string, string | number>) =>
    tc(`calc.paceTable.distanceInTime.${field}` as ContentKey, { minutes, ...params });
  const rows = distanceInTimeRows(minutes);
  const at6 = formatDistance(rows.find((r) => r.paceSecPerKm === 360)?.distanceKm ?? 0);
  const title = k("title");
  const path = pathOf(minutes);
  const faq = [1, 2, 3].map((n) => ({
    q: k(`faq${n}q`),
    a: k(`faq${n}a`, { at6, seconds: minutes * 60 }),
  }));
  const links = [
    { href: calcPath("pace"), label: tc("calc.paceTable.linkPace") },
    { href: calcPath("predict"), label: tc("calc.paceTable.linkPredict") },
    { href: "/tabela-tempa/10-km", label: tc("calc.paceTable.items.10-km.name") },
    { href: "/tempo", label: tc("calc.paceTable.hubLink") },
  ];

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: tc("calc.paceTable.homeCrumb"), path: "/tabela-tempa" },

    { name: k("name"), path },

  ];

  const graph = [
    {
      "@type": "WebPage",
      name: title,
      description: k("description"),
      url: absoluteUrl(path),
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={title} lead={k("lead")} />
      <FreeNote />
      <Card>
        <ScrollRegion label={k("caption")}>
          <table className="w-full text-md">
            <caption className="pb-2 text-left text-sm font-semibold text-ink">{k("caption")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{tc("calc.paceTable.colPace")}</th>
                <th scope="col" className="py-2 font-medium">{tc("calc.paceTable.distanceInTime.colDistance")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.paceSecPerKm} className="border-b border-line last:border-0">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold tabular-nums text-ink">{r.pace}</th>
                  <td className="py-2 tabular-nums text-ink">{formatDistance(r.distanceKm)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </Card>
      <div className="print:hidden">
        <CopyCodeButton
          code={distanceInTimeTsv(minutes, [tc("calc.paceTable.colPace"), tc("calc.paceTable.distanceInTime.colDistance")])}
          label={tc("calc.paceTable.copy")}
          copied={tc("calc.paceTable.copied")}
          failed={tc("calc.paceTable.copyFailed")}
        />
      </div>
      <p className="max-w-prose text-xs text-muted">{k("disclaimer")}</p>
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{k("faqTitle")}</SectionTitle>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <SectionTitle size="lg">{tc("calc.paceTable.linksTitle")}</SectionTitle>
        <ul className="flex flex-wrap gap-2">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <SectionTitle size="lg">{k("otherTimes")}</SectionTitle>
        <ul className="flex flex-wrap gap-2">
          {DISTANCE_IN_TIME_MINUTES.filter((m) => m !== minutes).map((m) => (
            <li key={m}>
              <Link href={pathOf(m)} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {tc("calc.paceTable.distanceInTime.linkTimeName", { minutes: m })}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
