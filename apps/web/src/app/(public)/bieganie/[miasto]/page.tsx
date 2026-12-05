import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cityVerificationNote } from "@wydolni/core/city-pages";
import { getCityPage, readCityPages } from "@/lib/city-catalog-files";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, publisherJsonLd, CONTENT_MODIFIED } from "@/components/calc/seo";
import { HealthDisclaimer } from "@/components/legal/HealthDisclaimer";
import { Badge } from "@/components/ui/Badge";
import { ArticleLayout } from "@/components/article/ArticleLayout";
import { Disclosure } from "@/components/ui/Disclosure";
import { H2_CLASS } from "@/components/ui/layout";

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
      <ArticleLayout
        title={h1}
        path={pathOf(city.slug)}
        lead={city.intro}
        modified={city.verifiedAt ?? CONTENT_MODIFIED}
        hub={{ name: t("bieganie.crumb"), path: "/bieganie" }}
        links={tools}
      >
        <section aria-labelledby="city-places" className="flex flex-col gap-3">
          <h2 id="city-places" className={H2_CLASS}>{t("bieganie.placesHeading")}</h2>
          <ul className="flex flex-col gap-3">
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
        </section>
        <div className="flex max-w-prose flex-col gap-3">
          <Disclosure summary={t("bieganie.sourcesHeading")}>
            <ul className="flex flex-col">
              {city.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted">{t("bieganie.noDates")}</p>
          </Disclosure>
          <Disclosure summary={t("bieganie.otherHeading")}>
            <ul className="flex flex-wrap gap-x-4">
              {readCityPages().filter((c) => c.slug !== city.slug).map((c) => (
                <li key={c.slug}>
                  <Link href={pathOf(c.slug)} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">{c.name}</Link>
                </li>
              ))}
            </ul>
          </Disclosure>
        </div>
        <HealthDisclaimer kind="general" />
      </ArticleLayout>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
