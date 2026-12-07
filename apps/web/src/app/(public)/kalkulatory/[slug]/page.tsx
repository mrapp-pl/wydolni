import { ThresholdPaceExplainer } from "@/components/calc/ThresholdPaceExplainer";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcArticle, CalcMethodLead } from "@/components/calc/CalcArticle";
import { RelatedCalcs, RelatedPages } from "@/components/calc/CalcIndex";
import { AllCalcsGroups, CalcBackToGoal } from "@/components/calc/CalcBack";
import { FavouriteButton } from "@/components/calc/FavouriteCalcs";
import { RecordRecent } from "@/components/calc/RecentCalcs";
import { CalcWidget } from "@/components/calc/CalcWidget";
import { calcFaq, faqJsonLd } from "@/components/calc/faq";
import { FEATURED } from "@/components/calc/goals";
import { CALCULATORS, calcBySlug } from "@/components/calc/registry";
import { breadcrumbJsonLd, jsonLdHtml, pageMetadata, webApplicationJsonLd } from "@/components/calc/seo";
import { GelsAnswer } from "@/components/calc/GelsAnswer";
import { relatedLinks } from "@/components/site/RelatedContent";
import { relatedForCalculator } from "@wydolni/core/related-content";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { PageHeader } from "@/components/ui/PageHeader";
import { calcReportUrl } from "@/lib/feedback-links";
import { PRERENDERED, prerenderSubset } from "@/lib/prerender";
import { SectionTitle } from "@/components/ui/SectionTitle";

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
  // One-line benefit under the H1 (only the featured tools have one); the "free, no account" promise moves to the page footer.
  const benefit = (FEATURED as readonly string[]).includes(entry.id) ? t(`calc.hub.featured.${entry.id as "pace"}.benefit`) : undefined;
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
      <PageHeader title={title} lead={benefit} />
      <RecordRecent id={entry.id} known={CALCULATORS.map((c) => c.id)} />
      <CalcBackToGoal basePath="/kalkulatory" id={entry.id} />
      <Card>
        <CalcWidget id={entry.id} />
      </Card>
      <FavouriteButton id={entry.id} known={CALCULATORS.map((c) => c.id)} labels={{ add: t("calc.hub.favouriteAdd"), remove: t("calc.hub.favouriteRemove") }} />
      <CalcMethodLead entry={entry} />
      {/* Przykład, reszta metody, zastrzeżenia i źródła: zwinięte, żeby kalkulator był od razu pod ręką (treść zostaje w HTML). */}
      <Disclosure summary={t("calc.common.details")}>
        <div className="flex flex-col gap-4">
          <p className="max-w-prose text-md text-ink">{description}</p>
          <CalcArticle entry={entry} />
        </div>
      </Disclosure>
      {entry.id === "trainingPaces" ? <ThresholdPaceExplainer /> : null}
      <section className="flex flex-col gap-3">
        <SectionTitle size="lg">{t("calc.faq.title")}</SectionTitle>
        {faq.map((f) => (
          <div key={f.q}>
            <h3 className="text-md font-semibold text-ink">{f.q}</h3>
            <p className="max-w-prose text-md text-ink">{f.a}</p>
          </div>
        ))}
      </section>
      {entry.id === "gels" ? <GelsAnswer /> : null}
      <RelatedCalcs basePath="/kalkulatory" entry={entry} />
      <RelatedPages
        allCalcs={<AllCalcsGroups basePath="/kalkulatory" />}
        allCalcsCount={CALCULATORS.length}
        extra={entry.id === "predict" || entry.id === "marathon" ? [{ href: "/poradniki/wzor-riegela", label: t("calc.index.moreRiegel") }] : []}
        guides={relatedLinks(relatedForCalculator(entry.id), entry.id === "predict" || entry.id === "marathon" ? ["/poradniki/wzor-riegela"] : [])}
      />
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
      <p className="text-xs text-muted">
        {t("site.freeNote")} {t("calc.common.privacy")}
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}
