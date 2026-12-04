import type { Metadata } from "next";
import Link from "next/link";
import { userDrivenChanges } from "@wydolni/core/changelog";
import { missingCities } from "@wydolni/core/content-gaps";
import { CHANGELOG } from "@wydolni/core/changelog.data";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { INLINE_LINK } from "@/components/ui/card-link";
import { PageHeader } from "@/components/ui/PageHeader";
import { formatDayLong } from "@/lib/format-day";
import { readCityPages } from "@/lib/city-catalog-files";
import { CITY_RECIPE_URL, CONTRIBUTING_PR_URL, HELP_PATHS, newCityFileUrl, PR_PATHS } from "@/lib/help-paths";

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
  const shipped = userDrivenChanges(CHANGELOG, 10);
  const missing = missingCities(readCityPages().map((c) => c.slug));
  const graph = [
    {
      "@type": "WebPage",
      name: TITLE,
      description: DESCRIPTION,
      url: absoluteUrl(PATH),
      inLanguage: "pl-PL",
      dateModified: CONTENT_MODIFIED,
    },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("help.name"), path: PATH },
    ]),
  ];
  return (
    <>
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
      <section aria-labelledby="pr-title" className="flex max-w-prose flex-col gap-3">
        <h2 id="pr-title" className="text-lg font-semibold text-ink">
          {t("help.pr.title")}
        </h2>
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
      </section>
      {missing.length > 0 ? (
        <section aria-labelledby="missing-title" className="flex max-w-prose flex-col gap-3">
          <h2 id="missing-title" className="text-lg font-semibold text-ink">
            {t("help.missing.title")}
          </h2>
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
        </section>
      ) : null}
      {shipped.length > 0 ? (
        <section aria-labelledby="shipped-title" className="flex max-w-prose flex-col gap-3">
          <h2 id="shipped-title" className="text-lg font-semibold text-ink">
            {t("help.shipped.title")}
          </h2>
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
        </section>
      ) : null}
      <p className="max-w-prose text-md text-ink">
        <Link href="/pomoz/dodaj-start" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("help.builder.link")}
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
