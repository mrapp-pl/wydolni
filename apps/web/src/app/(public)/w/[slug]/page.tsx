import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { SHARE_PREVIEW_CALCS, sharePreviewTarget } from "@wydolni/core/share-preview";
import { t } from "@wydolni/ui-tokens/i18n";
import { calcBySlug } from "@/components/calc/registry";
import { pageMetadata, OG_IMAGE } from "@/components/calc/seo";
import { PageHeader } from "@/components/ui/PageHeader";
import { buttonClasses } from "@/components/ui/button-styles";
import { RedirectNow } from "./RedirectNow";

// Strona „podglądu” udostępnionego wyniku (#751). Zwraca 200 z og:image z trasy `karta` (komunikatory nie idą za
// przekierowaniem), a człowieka od razu przenosi na kalkulator. Poza indeksem; kanoniczny adres to sam kalkulator,
// dzięki czemu strony kalkulatorów zostają w pełni statyczne. Do adresów trafiają tylko pola znanego kalkulatora.

type Props = PageProps<"/w/[slug]">;

// Jak /kalkulatory/[slug]: zamknięta lista kalkulatorów, a parametry zapytania czytane dopiero w <Suspense>.
export const instant = false;

export function generateStaticParams() {
  return Object.keys(SHARE_PREVIEW_CALCS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const entry = calcBySlug(slug);
  const target = entry ? sharePreviewTarget(slug, await searchParams) : null;
  if (!entry || !target) return { title: t("site.notFound.title"), robots: { index: false } };
  const title = t(`calc.calculators.${entry.id}.title`);
  const description = t(`calc.calculators.${entry.id}.description`);
  const image = target.cardPath ? { url: target.cardPath, width: 1200, height: 630, alt: title } : OG_IMAGE;
  return { ...pageMetadata({ title, description, path: `/kalkulatory/${entry.slug}`, image }), robots: { index: false, follow: false } };
}

async function Preview({ params, searchParams }: Props) {
  const slug = (await params).slug;
  const entry = calcBySlug(slug);
  const target = entry ? sharePreviewTarget(slug, await searchParams) : null;
  if (!entry || !target) notFound();
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={t(`calc.calculators.${entry.id}.name`)} lead={t("calc.common.previewLead")} />
      <a href={target.calcPath} className={buttonClasses("primary", "md")}>
        {t("calc.common.previewOpen")}
      </a>
      <RedirectNow to={target.calcPath} />
    </div>
  );
}

export default function SharePreviewPage(props: Props) {
  return (
    <Suspense fallback={null}>
      <Preview {...props} />
    </Suspense>
  );
}
