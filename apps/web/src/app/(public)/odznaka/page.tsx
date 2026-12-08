import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { PageHeader } from "@/components/ui/PageHeader";
import { BADGE_FILES, BADGE_SIZE, badgeSnippet, type BadgeVariant } from "@/lib/badge";
import { siteUrl } from "@/lib/blog";
import { SectionTitle } from "@/components/ui/SectionTitle";

const PATH = "/odznaka";
const TITLE = t("badge.title");
const DESCRIPTION = t("badge.lead");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

const VARIANTS: readonly BadgeVariant[] = ["light", "dark"];

export default function BadgePage() {
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("badge.name"), path: PATH },
  ];
  const site = siteUrl();
  const graph = [
    breadcrumbJsonLd(crumbs),
  ];
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("badge.name")} lead={t("badge.lead")} />
      <div className="flex max-w-prose flex-col gap-4">
        {VARIANTS.map((v) => {
          const label = t(v === "light" ? "badge.light" : "badge.dark");
          const code = badgeSnippet(site, v, t("badge.alt"));
          return (
            <Card as="section" key={v}>
              <SectionTitle size="lg">{label}</SectionTitle>
              {/* eslint-disable-next-line @next/next/no-img-element -- statyczne SVG, bez optymalizacji */}
              <img src={BADGE_FILES[v]} width={BADGE_SIZE.width} height={BADGE_SIZE.height} alt={t("badge.alt")} loading="lazy" className="mt-3" />
              <label className="mt-3 block text-sm text-muted" htmlFor={`code-${v}`}>
                {t("badge.codeLabel", { variant: label.toLowerCase() })}
              </label>
              <textarea
                id={`code-${v}`}
                readOnly
                rows={3}
                defaultValue={code}
                className="mt-1 w-full rounded-lg border border-line bg-surface p-2 font-mono text-sm text-ink"
              />
              <div className="mt-2">
                <CopyCodeButton code={code} label={t("badge.copy")} copied={t("badge.copied")} failed={t("badge.copyFailed")} />
              </div>
            </Card>
          );
        })}
        <p className="text-md text-ink">{t("badge.how")}</p>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
