import { ThresholdPaceExplainer } from "@/components/calc/ThresholdPaceExplainer";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcArticle, CalcMethodLead } from "@/components/calc/CalcArticle";
import { RelatedCalcs, RelatedPages } from "@/components/calc/CalcIndex";
import { AllCalcsDisclosure, CalcBackToGoal } from "@/components/calc/CalcBack";
import { FavouriteButton } from "@/components/calc/FavouriteCalcs";
import { RecordRecent } from "@/components/calc/RecentCalcs";
import { CalcWidget } from "@/components/calc/CalcWidget";
import { calcFaq, faqJsonLd } from "@/components/calc/faq";
import { CALCULATORS, calcBySlug } from "@/components/calc/registry";
import { breadcrumbJsonLd, jsonLdHtml, pageMetadata, webApplicationJsonLd } from "@/components/calc/seo";
import { GelsAnswer } from "@/components/calc/GelsAnswer";
import { RelatedContent } from "@/components/site/RelatedContent";
import { relatedForCalculator } from "@wydolni/core/related-content";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { PageHeader } from "@/components/ui/PageHeader";
import { FreeNote } from "@/components/site/FreeNote";
import { calcReportUrl } from "@/lib/feedback-links";
import { PRERENDERED, prerenderSubset } from "@/lib/prerender";

// Zamknięta lista adresów, przy budowie tylko wybrane (lib/prerender.ts), reszta przy pierwszym wejściu → ISR. Parametry czytamy
// od razu, bez <Suspense>. `ensureStatic = "navigation"`: nieznany adres nie dostaje od razu powłoki strony
// (Partial Prefetching), tylko czeka na pełny render, więc notFound() trafia przed strumieniem → HTTP 404 z `noindex`.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return prerenderSubset(CALCULATORS.map((c) => c.slug), PRERENDERED.kalkulatory).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/kalkulatory/[slug]">): Promise<Metadata> {
  const entry = calcBySlug((await params).slug);
  // notFound() tutaj zostawiało tytuł karty „Wydolni” — tytuł 404 dajemy wprost, a 404 zwraca sama strona.
  if (!entry) return { title: t("site.notFound.title"), robots: { index: false } };
  const title = t(`calc.calculators.${entry.id}.title`);
  const description = t(`calc.calculators.${entry.id}.description`);
  return pageMetadata({ title, description, path: `/kalkulatory/${entry.slug}`, image: null }); // image: from this segment's opengraph-image.tsx
}

export default async function CalculatorPage({ params }: PageProps<"/kalkulatory/[slug]">) {
  const entry = calcBySlug((await params).slug);
  if (!entry) notFound();
  const name = t(`calc.calculators.${entry.id}.name`);
  const title = t(`calc.calculators.${entry.id}.title`);
  const description = t(`calc.calculators.${entry.id}.description`);
  const path = `/kalkulatory/${entry.slug}`;
  const faq = calcFaq(entry.id);

  // Bez ocen i cen: kalkulator jest darmowy i nie zbieramy recenzji.
  const graph = [
    webApplicationJsonLd({ name: title, alternateName: name, description, path, browserRequirements: "JavaScript" }),
    faqJsonLd(faq),
    breadcrumbJsonLd([
      { name: t("calc.common.home"), path: "/" },
      { name: t("calc.index.title"), path: "/kalkulatory" },
      { name, path },
    ]),
  ];

  return (
    <>
      <PageHeader title={title} />
      <FreeNote />
      <RecordRecent id={entry.id} known={CALCULATORS.map((c) => c.id)} />
      <CalcBackToGoal basePath="/kalkulatory" id={entry.id} />
      <Card>
        <CalcWidget id={entry.id} />
      </Card>
      <FavouriteButton id={entry.id} known={CALCULATORS.map((c) => c.id)} labels={{ add: t("calc.hub.favouriteAdd"), remove: t("calc.hub.favouriteRemove") }} />
      <CalcMethodLead entry={entry} />
      {/* Przykład, reszta metody, zastrzeżenia i źródła: zwinięte, żeby kalkulator był od razu pod ręką (treść zostaje w HTML). */}
      <details className="group rounded-card border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-md font-semibold text-ink sm:px-5 [&::-webkit-details-marker]:hidden">
          {t("calc.common.details")}
          <Icon name="chevronRight" size={18} className="text-muted transition-transform group-open:rotate-90" />
        </summary>
        <div className="flex flex-col gap-4 border-t border-line px-4 py-4 sm:px-5">
          <p className="max-w-prose text-md text-ink">{description}</p>
          <CalcArticle entry={entry} />
        </div>
      </details>
      {entry.id === "trainingPaces" ? <ThresholdPaceExplainer /> : null}
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-ink">{t("calc.faq.title")}</h2>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      {entry.id === "gels" ? <GelsAnswer /> : null}
      <RelatedCalcs basePath="/kalkulatory" entry={entry} />
      <AllCalcsDisclosure basePath="/kalkulatory" />
      <RelatedPages extra={entry.id === "predict" || entry.id === "marathon" ? [{ href: "/poradniki/wzor-riegela", label: t("calc.index.moreRiegel") }] : []} />
      <RelatedContent refs={relatedForCalculator(entry.id)} exclude={entry.id === "predict" || entry.id === "marathon" ? ["/poradniki/wzor-riegela"] : []} />
      <p>
        <a
          href={calcReportUrl(path, title)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink"
        >
          {t("site.feedback.reportResult")}
          <span className="sr-only"> {t("site.feedback.newTab")}</span>
        </a>
      </p>
      <p className="text-xs text-muted">{t("calc.common.privacy")}</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
