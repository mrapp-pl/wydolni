import type { Metadata } from "next";
import Link from "next/link";
import { userDrivenChanges } from "@wydolni/core/changelog";
import { missingCities, unverifiedCities } from "@wydolni/core/content-gaps";
import { CHANGELOG } from "@wydolni/core/changelog.data";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { INLINE_LINK } from "@/components/ui/card-link";
import { Disclosure } from "@/components/ui/Disclosure";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDayLong } from "@/lib/format-day";
import { readCityPages } from "@/lib/city-catalog-files";
import { editOnGithubUrl } from "@/lib/content-source";
import { CITY_RECIPE_URL, CONTRIBUTING_PR_URL, HELP_PATHS, newCityFileUrl, PR_PATHS } from "@/lib/help-paths";
import { plTrackBuilder } from "./dodaj-bieznie/texts";

const PATH = "/pomoz";
const TITLE = t("help.title");
const DESCRIPTION = t("help.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function HelpPage() {
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("help.name"), path: PATH },
  ];
  const shipped = userDrivenChanges(CHANGELOG, 10);
  const cityPages = readCityPages();
  const missing = missingCities(cityPages.map((c) => c.slug));
  const toCheck = unverifiedCities(cityPages).flatMap((c) => {
    const href = editOnGithubUrl(`/bieganie/${c.slug}`);
    return href ? [{ slug: c.slug, name: c.name, href }] : [];
  });
  const graph = [
    {
      "@type": "WebPage",
      name: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      dateModified: CONTENT_MODIFIED,
    },
    breadcrumbJsonLd(crumbs),
  ];
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("help.name")} lead={t("help.lead")} />
      <ul className="flex max-w-prose flex-col gap-3">
        {HELP_PATHS.map((p) => (
          <li key={p.id}>
            <Card as="div">
              <h2 className="text-lg font-semibold text-ink">{t(`help.paths.${p.id}.title`)}</h2>
              <p className="mt-1 text-md text-ink">{t(`help.paths.${p.id}.text`)}</p>
              <p className="mt-2">
                <a
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
                >
                  {t(`help.paths.${p.id}.link`)}
                  <span className="sr-only"> {t("help.newTab")}</span>
                </a>
              </p>
            </Card>
          </li>
        ))}
      </ul>
      <div className="max-w-prose">
        <Disclosure summary={t("help.pr.title")}>
          <div className="flex flex-col gap-3">
        <p className="text-md text-ink">{t("help.pr.lead")}</p>
        <Card as="div">
          <ul className="flex flex-col gap-3">
            {PR_PATHS.map((p) => (
              <li key={p.id}>
                <h3 className="text-md font-semibold text-ink">{t(`help.pr.rows.${p.id}.title`)}</h3>
                <p className="text-md text-ink">{t(`help.pr.rows.${p.id}.text`)}</p>
                <a
                  href={p.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
                >
                  {t("help.pr.fileLink")}
                  <span className="sr-only">
                    {" "}
                    {t(`help.pr.rows.${p.id}.title`)} {t("help.newTab")}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3">
            <a
              href={CONTRIBUTING_PR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
            >
              {t("help.pr.guideLink")}
              <span className="sr-only"> {t("help.newTab")}</span>
            </a>
          </p>
        </Card>
          </div>
        </Disclosure>
      </div>
      {missing.length > 0 ? (
        <div className="max-w-prose">
          <Disclosure summary={t("help.missing.title")}>
            <div className="flex flex-col gap-3">
          <p className="text-md text-ink">{t("help.missing.lead")}</p>
          <Card as="div">
            <ul className="flex flex-col">
              {missing.map((c) => (
                <li key={c.slug}>
                  <a
                    href={newCityFileUrl(c.slug)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
                  >
                    {t("help.missing.item", { name: c.name })}
                    <span className="sr-only"> {t("help.newTab")}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2">
              <a
                href={CITY_RECIPE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
              >
                {t("help.missing.recipe")}
                <span className="sr-only"> {t("help.newTab")}</span>
              </a>
            </p>
          </Card>
            </div>
          </Disclosure>
        </div>
      ) : null}
      {toCheck.length > 0 ? (
        <div className="max-w-prose">
          <Disclosure summary={t("help.unverified.title")}>
            <div className="flex flex-col gap-3">
              <p className="text-md text-ink">{t("help.unverified.lead")}</p>
              <Card as="div">
                <ul className="flex flex-col">
                  {toCheck.map((c) => (
                    <li key={c.slug}>
                      <a
                        href={c.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
                      >
                        {t("help.unverified.item", { name: c.name })}
                        <span className="sr-only"> {t("help.newTab")}</span>
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mt-2">
                  <a
                    href={CITY_RECIPE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
                  >
                    {t("help.missing.recipe")}
                    <span className="sr-only"> {t("help.newTab")}</span>
                  </a>
                </p>
              </Card>
            </div>
          </Disclosure>
        </div>
      ) : null}
      {shipped.length > 0 ? (
        <div className="max-w-prose">
          <Disclosure summary={t("help.shipped.title")}>
            <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-3">
            {shipped.map((e) => (
              <li key={e.id}>
                <Card as="div">
                  <h3 className="text-md font-semibold text-ink">{e.title}</h3>
                  <p className="mt-0.5 text-sm text-muted">
                    <time dateTime={e.date}>{formatDayLong(e.date)}</time>
                  </p>
                  <p className="mt-1 text-md text-ink">{e.summary}</p>
                </Card>
              </li>
            ))}
          </ul>
          <p className="text-sm">
            <Link href="/zmiany" className={INLINE_LINK}>
              {t("help.shipped.all")}
            </Link>
          </p>
            </div>
          </Disclosure>
        </div>
      ) : null}
      <p className="max-w-prose text-md text-ink">
        <Link href="/pomoz/dodaj-start" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("help.builder.link")}
        </Link>
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/pomoz/dodaj-bieg-cykliczny" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("help.recurringBuilder.link")}
        </Link>
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/pomoz/dodaj-bieznie" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {plTrackBuilder.link}
        </Link>
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/pomoz/dodaj-miasto" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("help.cityBuilder.link")}
        </Link>
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/odznaka" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("help.badgeLink")}
        </Link>
      </p>
      <p className="max-w-prose text-sm text-muted">{t("help.privacy")}</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
