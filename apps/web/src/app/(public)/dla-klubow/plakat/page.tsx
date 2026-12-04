import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE } from "@/components/calc/seo";
import { PrintButton } from "@/components/ui/PrintButton";
import { PrintFooter } from "@/components/site/PrintFooter";
import { QrCode } from "@/components/site/QrCode";

const PATH = "/dla-klubow/plakat";
const TARGETS = [
  { id: "qrGroup", path: "/narzedzia/trening-grupowy" },
  { id: "qrTable", path: "/tabela-tempa/10-km" },
] as const;

export const metadata: Metadata = {
  title: t("clubs.poster.title"),
  description: t("clubs.poster.description"),
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: t("clubs.poster.title"), description: t("clubs.poster.description"), url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

export default function ClubPosterPage() {
  const graph = [
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("clubs.name"), path: "/dla-klubow" },
      { name: t("clubs.poster.title"), path: PATH },
    ]),
  ];
  return (
    <>
      <div className="flex max-w-prose flex-col gap-3 print:hidden">
        <p className="text-md text-ink">{t("clubs.poster.printHint")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <PrintButton label={t("clubs.poster.printButton")} />
          <Link href="/dla-klubow" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
            {t("clubs.name")}
          </Link>
        </div>
      </div>
      <article className="print-poster mx-auto flex w-full max-w-3xl flex-col gap-6 rounded-lg border border-line bg-white p-6 text-black print:max-w-none print:border-0 print:p-0">
        <h1 className="text-xxl font-bold">{t("clubs.poster.heading")}</h1>
        <ul className="flex flex-col gap-2 text-xl">
          <li>{t("clubs.poster.lead1")}</li>
          <li>{t("clubs.poster.lead2")}</li>
          <li>{t("clubs.poster.lead3")}</li>
        </ul>
        <ul className="grid gap-6 sm:grid-cols-2">
          {TARGETS.map((target) => {
            const url = absoluteUrl(target.path);
            return (
              <li key={target.id} className="flex flex-col items-center gap-2 text-center">
                <QrCode text={url} label={t("clubs.poster.qrLabel", { url })} className="h-auto w-full max-w-64" />
                <p className="text-lg font-semibold">{t(`clubs.poster.${target.id}`)}</p>
              </li>
            );
          })}
        </ul>
        <PrintFooter path="" />
      </article>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
