import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { KIT_TOOLS } from "@/lib/club-kit";
import { CopyRowLinkButton } from "@/components/calc/CopyRowLinkButton";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/dla-klubow/zestaw";
const TITLE = t("clubs.kit.title");
const DESCRIPTION = t("clubs.kit.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

const CHECKLIST = ["one", "two", "three", "four", "five", "six"] as const;

export default function ClubKitPage() {
  const graph = [
    { "@type": "WebPage", name: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), inLanguage: "pl-PL", isAccessibleForFree: true, dateModified: CONTENT_MODIFIED },
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("clubs.name"), path: "/dla-klubow" },
      { name: t("clubs.kit.name"), path: PATH },
    ]),
  ];
  return (
    <>
      <PageHeader title={t("clubs.kit.name")} lead={t("clubs.kit.lead")} />
      <section aria-labelledby="kit-tools" className="flex max-w-prose flex-col gap-3">
        <h2 id="kit-tools" className="text-lg font-semibold text-ink">
          {t("clubs.kit.toolsTitle")}
        </h2>
        <p className="text-md text-ink">{t("clubs.kit.toolsLead")}</p>
        <ul className="flex flex-col gap-3">
          {KIT_TOOLS.map((tool) => {
            const name = t(`clubs.kit.tools.${tool.id}.name`);
            return (
              <li key={tool.id}>
                <Card as="div">
                  <p className="font-semibold text-ink">{name}</p>
                  <p className="mt-1 text-md text-ink">{t(`clubs.kit.tools.${tool.id}.text`)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4">
                    <Link href={tool.href} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
                      {t("clubs.kit.openExample")}
                      <span className="sr-only">: {name}</span>
                    </Link>
                    <CopyRowLinkButton
                      url={absoluteUrl(tool.href)}
                      label={t("clubs.kit.copyLabel", { name })}
                      copied={t("clubs.kit.copied")}
                      failed={t("clubs.kit.failed")}
                    />
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="kit-print" className="flex max-w-prose flex-col gap-2">
        <h2 id="kit-print" className="text-lg font-semibold text-ink">
          {t("clubs.kit.printTitle")}
        </h2>
        <p className="text-md text-ink">{t("clubs.kit.printText")}</p>
      </section>
      <section aria-labelledby="kit-checklist" className="flex max-w-prose flex-col gap-2">
        <h2 id="kit-checklist" className="text-lg font-semibold text-ink">
          {t("clubs.kit.checklistTitle")}
        </h2>
        <ol className="list-decimal pl-6 text-md text-ink">
          {CHECKLIST.map((id) => (
            <li key={id}>{t(`clubs.kit.checklist.${id}`)}</li>
          ))}
        </ol>
      </section>
      <p className="max-w-prose text-xs text-muted">{t("clubs.kit.disclaimer")}</p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/dla-klubow" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("clubs.kit.back")}
        </Link>
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
