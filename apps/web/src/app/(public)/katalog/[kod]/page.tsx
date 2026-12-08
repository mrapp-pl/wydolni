import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EXAMPLE_10K_SECONDS } from "@wydolni/core/calculators";
import { CATALOG, catalogMetaDescription, getUnit, isRotatedUnit, neighborUnits, LEVELS, UNIT_CATEGORIES, unitPaces, type CatalogUnit } from "@wydolni/core/catalog";
import { t10kFromResult } from "@wydolni/core/paces";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { unitPath } from "@/components/calc/catalog";
import { BackLink } from "@/components/calc/CalcIndex";
import { formatPaceRange } from "@/components/calc/format";
import { calcPath } from "@/components/calc/registry";
import { ResultTable } from "@/components/calc/results";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { PRERENDERED, prerenderSubset } from "@/lib/prerender";
import { SectionTitle } from "@/components/ui/SectionTitle";

// Zamknięta lista adresów, przy budowie tylko wybrane (lib/prerender.ts), reszta przy pierwszym wejściu → ISR. Parametry czytamy
// od razu, bez <Suspense>. `ensureStatic = "navigation"`: nieznany adres nie dostaje od razu powłoki strony
// (Partial Prefetching), tylko czeka na pełny render, więc notFound() trafia przed strumieniem → HTTP 404 z `noindex`.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return prerenderSubset(CATALOG.map((unit) => unit.code.toLowerCase()), PRERENDERED.katalog).map((kod) => ({ kod }));
}

const unitFrom = (kod: string) => getUnit(kod.toUpperCase());

const metaDescription = (unit: CatalogUnit) =>
  catalogMetaDescription(unit, t("calc.catalog.metaDescriptionSuffix"));

export async function generateMetadata({ params }: PageProps<"/katalog/[kod]">): Promise<Metadata> {
  const unit = unitFrom((await params).kod);
  // notFound() tutaj zostawiało tytuł karty „Wydolni” — tytuł 404 dajemy wprost, a 404 zwraca sama strona.
  if (!unit) return { title: t("site.notFound.title"), robots: { index: false } };
  const title = `${unit.code} · ${unit.name}`;
  const url = absoluteUrl(unitPath(unit.code));
  return {
    title,
    description: metaDescription(unit),
    alternates: { canonical: url },
    openGraph: { title, description: metaDescription(unit), url, locale: "pl_PL", type: "article", images: [OG_IMAGE] },
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle size="lg">{title}</SectionTitle>
      {children}
    </section>
  );
}

export default async function UnitPage({ params }: PageProps<"/katalog/[kod]">) {
  const unit = unitFrom((await params).kod);
  if (!unit) notFound();

  const categoryName = t(`calc.catalog.categoryNames.${unit.category}`);
  const avoided = LEVELS.filter((level) => !unit.levels.includes(level));
  const flags = [
    unit.quality ? t("calc.catalog.flags.quality") : null,
    unit.long ? t("calc.catalog.flags.long") : null,
    unit.insert ? t("calc.catalog.flags.insert") : null,
    isRotatedUnit(unit) ? t("calc.catalog.flags.rotated") : null,
  ].filter((flag): flag is string => flag !== null);
  const siblings = CATALOG.filter((u) => u.category === unit.category && u.code !== unit.code);
  const examples = unit.levels.map((level) => {
    const seconds = EXAMPLE_10K_SECONDS[level];
    return { level, seconds, paces: unitPaces(unit, t10kFromResult({ kind: "10k", timeSeconds: seconds })!) };
  });
  const path = unitPath(unit.code);
  const { prev, next } = neighborUnits(unit.code);

  const crumbs = [

    { name: t("calc.common.home"), path: "/" },

    { name: t("calc.catalog.title"), path: "/katalog" },

    { name: unit.code, path },

  ];

  const graph = [
    {
      "@type": "WebPage",
      name: `${unit.code} · ${unit.name}`,
      description: metaDescription(unit),
      url: absoluteUrl(path),
      inLanguage: "pl-PL",
      dateModified: CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
      about: {
        "@type": "ExercisePlan",
        name: unit.name,
        description: unit.description,
        exerciseType: "bieg",
        intensity: unit.intensity,
        ...(unit.recovery ? { restPeriods: unit.recovery } : {}),
      },
    },
    breadcrumbJsonLd(crumbs),
  ];

  return (
    <>
      <BackLink href="/katalog" label={t("calc.catalog.allCatalog")} />
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={`${unit.code} · ${unit.name}`} lead={unit.description} />

      <Card>
        <dl className="grid grid-cols-2 gap-x-6">
          {[
            { label: t("calc.catalog.category"), value: `${unit.category} · ${categoryName}` },
            { label: t("calc.catalog.intensity"), value: unit.intensity },
            ...(unit.recovery ? [{ label: t("calc.catalog.recovery"), value: unit.recovery }] : []),
            { label: t("calc.catalog.phases"), value: unit.phases.map((p) => `${p} (${t(`calc.catalog.phaseNames.${p}`)})`).join(", ") },
            { label: t("calc.catalog.levels"), value: unit.levels.join(", ") },
          ].map((row) => (
            <div key={row.label} className="flex min-w-0 flex-col gap-1 py-2">
              <dt className="text-sm text-muted">{row.label}</dt>
              <dd className="text-md font-medium text-ink [overflow-wrap:anywhere]">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="flex flex-col gap-6">
        <Section title={t("calc.catalog.goal")}>
          <p className="max-w-prose text-md text-ink">{t(`calc.catalog.goals.${unit.category}`)}</p>
        </Section>

        <Section title={t("calc.catalog.when")}>
          <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-md text-ink">
            <li>
              {t("calc.catalog.phases")}: {unit.phases.map((p) => t(`calc.catalog.phaseNames.${p}`)).join(", ")}.
            </li>
            {avoided.length > 0 ? <li>{t("calc.catalog.notFor", { levels: avoided.join(", ") })}</li> : null}
            {flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
          <div className="flex max-w-prose flex-col gap-1 rounded-control bg-zebra p-3">
            <p className="text-sm font-medium text-muted">
              {t("calc.catalog.categoryRules")}: {categoryName}
            </p>
            <p className="text-md text-ink">{UNIT_CATEGORIES[unit.category].guidance}</p>
          </div>
        </Section>

        <Section title={t("calc.catalog.examplePaces")}>
          {unit.paceZones.length === 0 ? (
            <p className="max-w-prose text-md text-muted">{t("calc.catalog.byEffort")}</p>
          ) : (
            <>
              <p className="max-w-prose text-md text-muted">{t("calc.catalog.examplePacesLead")}</p>
              <div className="max-w-prose">
                <ResultTable
                  label={t("calc.catalog.examplePaces")}
                  columns={[
                    { label: t("calc.catalog.level") },
                    ...unit.paceZones.map((zone) => ({ label: `${zone} ${t("calc.common.perKm")}`, numeric: true })),
                  ]}
                  rows={examples.map(({ level, seconds, paces }) => [
                    <span key="l" className="whitespace-nowrap">
                      {t("calc.catalog.exampleLevel", { level, time: formatDuration(seconds) })}
                    </span>,
                    ...unit.paceZones.map((zone) => {
                      const range = paces[zone];
                      return (
                        <span key={zone} className="font-semibold">
                          {range ? formatPaceRange(range, "km") : "–"}
                        </span>
                      );
                    }),
                  ])}
                />
              </div>
            </>
          )}
          <div>
            <ButtonLink href={calcPath("trainingPaces")} variant="secondary">
              {t("calc.catalog.countForYou")}
            </ButtonLink>
          </div>
        </Section>

        {siblings.length > 0 ? (
          <Section title={t("calc.catalog.sameCategory", { category: categoryName })}>
            <ul className="flex flex-wrap gap-2">
              {siblings.map((u) => (
                <li key={u.code}>
                  <Link
                    href={unitPath(u.code)}
                    title={u.name}
                    className="flex min-h-10 pointer-coarse:min-h-11 items-center rounded-control border border-line bg-surface px-3 font-numeric text-md font-semibold text-ink hover:border-muted"
                  >
                    {u.code}
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}

        <Section title={t("calc.catalog.moreCalcs")}>
          <ul className="flex flex-wrap gap-3 text-md">
            {(["trainingPaces", "hrZones"] as const).map((id) => (
              <li key={id}>
                <Link href={calcPath(id)} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
                  {t(`calc.tabs.${id}`)}
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <nav aria-label={t("calc.catalog.navLabel")} className="flex flex-wrap justify-between gap-3">
          {prev ? (
            <Link href={unitPath(prev.code)} title={prev.name} className="flex min-h-11 items-center rounded-control border border-line bg-surface px-3 text-md font-semibold text-ink [overflow-wrap:anywhere] hover:border-muted">
              ← {t("calc.catalog.prevUnit", { code: prev.code })}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={unitPath(next.code)} title={next.name} className="flex min-h-11 items-center rounded-control border border-line bg-surface px-3 text-md font-semibold text-ink [overflow-wrap:anywhere] hover:border-muted">
              {t("calc.catalog.nextUnit", { code: next.code })} →
            </Link>
          ) : null}
        </nav>
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
