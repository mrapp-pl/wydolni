import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelCalc } from "@/components/calc/PanelCalc";
import { CALCULATORS, calcBySlug } from "@/components/calc/registry";
import { PRERENDERED, prerenderSubset } from "@/lib/prerender";

// Zamknięta lista adresów, przy budowie tylko wybrane (lib/prerender.ts), reszta przy pierwszym wejściu → ISR. Parametry czytamy
// od razu, bez <Suspense>. `ensureStatic = "navigation"`: nieznany adres nie dostaje od razu powłoki strony
// (Partial Prefetching), tylko czeka na pełny render, więc notFound() trafia przed strumieniem → HTTP 404 z `noindex`.
export const instant = false;
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return prerenderSubset(CALCULATORS.map((c) => c.slug), PRERENDERED.kalkulatory).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/app/kalkulatory/[slug]">): Promise<Metadata> {
  const entry = calcBySlug((await params).slug);
  if (!entry) return { title: t("site.notFound.title"), robots: { index: false } };
  return { title: t(`calc.calculators.${entry.id}.name`) };
}

/** Kalkulator w panelu: ta sama część interaktywna; opis metody i źródła są na stronie publicznej. */
export default async function PanelCalculatorPage({ params }: PageProps<"/app/kalkulatory/[slug]">) {
  const entry = calcBySlug((await params).slug);
  if (!entry) notFound();
  return <PanelCalc entry={entry} />;
}
