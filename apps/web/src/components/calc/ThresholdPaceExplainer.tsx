import Link from "next/link";
import { formatDecimal } from "@wydolni/core/calculators";
import { PACE_COEFFICIENTS } from "@wydolni/core/paces";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/ui/SectionTitle";

/** Statyczna sekcja o tempie progowym (fraza „tempo progowe kalkulator”) — liczby tylko z core. */
export function ThresholdPaceExplainer() {
  const q = PACE_COEFFICIENTS.Q;
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <SectionTitle size="lg">{t("calc.calculators.trainingPaces.thresholdTitle")}</SectionTitle>
      <p className="text-md text-ink">{t("calc.calculators.trainingPaces.thresholdWhat")}</p>
      <p className="text-md text-ink">
        {t("calc.calculators.trainingPaces.thresholdHow", { fast: formatDecimal(q.fast, 2), slow: formatDecimal(q.slow, 2) })}
      </p>
      <p className="text-sm text-muted">{t("calc.calculators.trainingPaces.thresholdDisclaimer")}</p>
      <Link href="/slownik" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
        {t("calc.calculators.trainingPaces.thresholdLink")}
      </Link>
    </section>
  );
}
