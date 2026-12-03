import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDistance } from "@wydolni/core/calculators";
import { goalPlanHref } from "@wydolni/core/goal-ics";
import { getPlanPage, planSeeAlso, PUBLISHED_PLAN_SLUGS, samplePlan } from "@wydolni/core/plan-page";
import { relatedForDistanceKm } from "@wydolni/core/related-content";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { calcPath } from "@/components/calc/registry";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, CONTENT_MODIFIED } from "@/components/calc/seo";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { ButtonLink } from "@/components/ui/Button";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { RelatedContent } from "@/components/site/RelatedContent";

type Props = { params: Promise<{ slug: string }> };

// Zamknięta lista adresów, w całości prerenderowana (jak /tempo/[slug]): nieznany adres → HTTP 404 z `noindex`.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return PUBLISHED_PLAN_SLUGS.map((slug) => ({ slug }));
}

const key = (slug: string, field: string) => `plany.${slug}.${field}` as MessageKey;
const pathOf = (slug: string) => `/plany/${slug}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!getPlanPage(slug)) return { title: t("site.notFound.title"), robots: { index: false } };
  const title = t(key(slug, "title"));
  const description = t(key(slug, "description"));
  const url = absoluteUrl(pathOf(slug));
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "article" }, // image: from this segment's opengraph-image.tsx
  };
}

export default async function PlanPage({ params }: Props) {
  const { slug } = await params;
  const spec = getPlanPage(slug);
  if (!spec || !PUBLISHED_PLAN_SLUGS.includes(slug)) notFound();
  const plan = samplePlan(spec);
  const km = (n: number) => formatDistance(n, 1);
  const faq = [1, 2, 3].map((n) => ({ q: t(key(slug, `faq${n}q`)), a: t(key(slug, `faq${n}a`)) }));
  const url = absoluteUrl(pathOf(slug));
  const goalHref = goalPlanHref(spec.kind);
  const seeAlso = planSeeAlso(slug);
  const seeAlsoLinks = [
    ...seeAlso.goalSlugs.map((g) => ({ href: `/tempo/${g}`, label: tc(`calc.targets.items.${g}.name` as ContentKey) })),
    ...(seeAlso.tableSlug
      ? [{ href: `/tabela-tempa/${seeAlso.tableSlug}`, label: t("plany.common.moreTable", { distance: t(key(slug, "distanceName")) }) }]
      : []),
  ];

  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("plany.crumb"), path: "/plany" },
    { name: t(key(slug, "breadcrumb")), path: pathOf(slug) },
  ];
  const graph = [
    {
      "@type": "WebPage",
      name: t(key(slug, "title")),
      description: t(key(slug, "description")),
      url,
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
    <div className="print-content flex flex-col gap-6">
      <Breadcrumbs crumbs={crumbs} label={t("calc.common.crumbsLabel")} />
      <PageHeader title={t(key(slug, "h1"))} lead={t(key(slug, "lead"))} />
      <FreeNote />

      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">{t(key(slug, "forWhoHeading"))}</h2>
        {t(key(slug, "forWhoText"))
          .split("\n\n")
          .map((p) => (
            <p key={p} className="max-w-prose text-md text-ink">
              {p}
            </p>
          ))}
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-md font-semibold text-ink">{t(key(slug, "weeksHeading"))}</h2>
        <p className="max-w-prose text-md text-ink">{t(key(slug, "weeksText"))}</p>
        <dl className="grid grid-cols-1 gap-2 text-md sm:grid-cols-2">
          {[
            [t("plany.common.factWeeks"), tp("plany.common.factWeeksValue", plan.weeks)],
            [t("plany.common.factDays"), String(plan.days.length)],
            [t("plany.common.factPeak"), t("plany.common.factPeakValue", { km: km(plan.peakWeekKm) })],
            [t("plany.common.factLong"), t("plany.common.factLongValue", { km: km(plan.longestRunKm) })],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 border-b border-line py-1">
              <dt className="text-muted">{label}</dt>
              <dd className="font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="flex flex-col gap-3">
        <h2 className="text-md font-semibold text-ink">{t("plany.common.exampleHeading")}</h2>
        <p className="max-w-prose text-sm text-muted">
          {t("plany.common.exampleLead", { week: plan.exampleWeek, weeks: plan.weeks, km: km(plan.volumeKm) })}
        </p>
        <ScrollRegion label={t("plany.common.exampleHeading")}>
          <table className="w-full text-md">
            <caption className="sr-only">{t("plany.common.exampleHeading")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{t("plany.common.colDay")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{t("plany.common.colSession")}</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">{t("plany.common.colKm")}</th>
                <th scope="col" className="py-2 font-medium">{t("plany.common.colNote")}</th>
              </tr>
            </thead>
            <tbody>
              {plan.days.map((d) => (
                <tr key={d.weekday} className="border-b border-line align-top">
                  <th scope="row" className="py-2 pr-3 text-left font-medium text-ink">
                    {t(`plany.weekdays.d${d.weekday as 1 | 2 | 3 | 4 | 5 | 6 | 7}`)}
                  </th>
                  <td className="py-2 pr-3 text-ink">{d.title}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-ink">{km(d.distanceKm)}</td>
                  <td className="py-2 text-muted">{d.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
        <p className="max-w-prose text-sm text-muted">{t("plany.common.notAdvice")}</p>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">{t("plany.common.restHeading")}</h2>
        <p className="max-w-prose text-md text-ink">
          {t("plany.common.restText", {
            runDays: tp("plany.common.dayCount", plan.days.length),
            restDays: tp("plany.common.dayCount", plan.restWeekdays.length),
            days: plan.restWeekdays.map((d) => t(`plany.weekdays.d${d as 1 | 2 | 3 | 4 | 5 | 6 | 7}`).toLowerCase()).join(", "),
          })}
        </p>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">{t("plany.common.howHeading")}</h2>
        <p className="max-w-prose text-md text-ink">{t("plany.common.howText")}</p>
      </Card>

      <Card className="flex flex-col items-start gap-3">
        <h2 className="text-md font-semibold text-ink">{t("plany.common.ctaHeading")}</h2>
        <p className="max-w-prose text-md text-ink">{t("plany.common.ctaText")}</p>
        <ButtonLink href="/app/plan">{t("plany.common.ctaButton")}</ButtonLink>
        {goalHref && (
          <Link href={goalHref} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
            {t("plany.common.goalLink")}
          </Link>
        )}
      </Card>

      <section className="flex max-w-prose flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("plany.common.faqTitle")}</h2>
        {faq.map((f) => (
          <div key={f.q} className="flex flex-col gap-1">
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>

      <HealthDisclaimer kind="general" />

      <section aria-labelledby="plan-see-also" className="flex flex-col gap-2 print:hidden">
        <h2 id="plan-see-also" className="text-lg font-semibold text-ink">{t("plany.common.moreGoals")}</h2>
        <ul className="flex flex-wrap gap-2">
          {seeAlsoLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <div className="print:hidden">
        <RelatedContent refs={relatedForDistanceKm(spec.distanceKm)} />
      </div>

      <nav aria-label={t("plany.common.moreHeading")} className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">{t("plany.common.moreHeading")}</h2>
        <ul className="flex flex-col gap-1 text-md">
          {[
            { href: "/tempo", label: t("plany.common.morePace", { distance: t(key(slug, "distanceName")) }) },
            { href: calcPath("pace"), label: t("plany.common.morePaceCalc") },
            { href: "/katalog", label: t("plany.common.moreCatalog") },
            { href: "/plany", label: t("plany.crumb") },
          ].map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </div>
  );
}
