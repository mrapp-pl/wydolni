import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cityVerificationNote } from "@wydolni/core/city-pages";
import { getCityPage, readCityPages } from "@/lib/city-catalog-files";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, CONTENT_MODIFIED } from "@/components/calc/seo";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";

type Props = { params: Promise<{ miasto: string }> };

// Zamknięta lista pięciu miast pilota (#181); nieznany adres → 404 z `noindex`.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return readCityPages().map((c) => ({ miasto: c.slug }));
}

const pathOf = (slug: string) => `/bieganie/${slug}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { miasto } = await params;
  const city = getCityPage(miasto);
  if (!city) return { title: t("site.notFound.title"), robots: { index: false } };
  const title = t("bieganie.title", { locative: city.locative });
  const description = t("bieganie.description", { locative: city.locative });
  const url = absoluteUrl(pathOf(city.slug));
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, locale: "pl_PL", type: "article" }, // image: from this segment's opengraph-image.tsx
  };
}

export default async function CityPage({ params }: Props) {
  const { miasto } = await params;
  const city = getCityPage(miasto);
  if (!city) notFound();
  const url = absoluteUrl(pathOf(city.slug));
  const h1 = t("bieganie.h1", { locative: city.locative });
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("bieganie.crumb"), path: "/bieganie" },
    { name: city.name, path: pathOf(city.slug) },
  ];
  const graph = [
    {
      "@type": "WebPage",
      name: h1,
      description: t("bieganie.description", { locative: city.locative }),
      url,
      inLanguage: "pl-PL",
      isAccessibleForFree: true,
      dateModified: city.verifiedAt ?? CONTENT_MODIFIED,
      publisher: publisherJsonLd(),
      about: { "@type": "City", name: city.name, address: { "@type": "PostalAddress", addressCountry: "PL" } },
    },
    {
      "@type": "ItemList",
      name: t("bieganie.placesHeading"),
      itemListElement: city.places.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: { "@type": "Place", name: p.name, description: p.note, address: { "@type": "PostalAddress", addressLocality: city.name, addressCountry: "PL" } },
      })),
    },
    breadcrumbJsonLd(crumbs),
  ];
  const tools = [
    { href: "/kalkulatory", label: t("bieganie.toolPace") },
    { href: "/plany", label: t("bieganie.toolPlans") },
    { href: "/plan-na-cel", label: t("bieganie.toolGoal") },
    { href: "/tempo", label: t("bieganie.toolTempo") },
  ];
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={h1} lead={city.intro} />
      <Card className="flex flex-col gap-3">
        <h2 className="text-md font-semibold text-ink">{t("bieganie.placesHeading")}</h2>
        <ul className="flex flex-col gap-2">
          {city.places.map((p) => (
            <li key={p.name} className="max-w-prose text-md text-ink">
              <strong>{p.name}.</strong> {p.note}
              {p.features && (
                <ul aria-label={t("bieganie.featuresLabel")} className="mt-1 flex flex-wrap gap-2">
                  {p.features.map((f) => (
                    <li key={f}><Badge tone="outline" className="font-normal">{t(`bieganie.feature.${f}`)}</Badge></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <p className="max-w-prose text-sm text-muted">{cityVerificationNote(city)}</p>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">{t("bieganie.sourcesHeading")}</h2>
        <ul className="flex flex-col gap-1">
          {city.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="max-w-prose text-sm text-muted">{t("bieganie.noDates")}</p>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">{t("bieganie.toolsHeading")}</h2>
        <ul className="flex flex-col gap-1">
          {tools.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{l.label}</Link>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="text-md font-semibold text-ink">{t("bieganie.otherHeading")}</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {readCityPages().filter((c) => c.slug !== city.slug).map((c) => (
            <li key={c.slug}>
              <Link href={pathOf(c.slug)} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{c.name}</Link>
            </li>
          ))}
        </ul>
      </Card>
      <HealthDisclaimer kind="general" />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
