import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { BackToMore } from "@/components/plan/BackToMore";
import { CalcHub } from "@/components/calc/CalcHub";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("panel.calculators.title") };

/** „Kalkulatory” w panelu: ten sam hub co na stronie publicznej (cele, polecane, ostatnio używane), linki do /app/kalkulatory/<slug>. */
export default function CalculatorsPage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("panel.calculators.title")} lead={t("calc.index.panelLead")} />
      <CalcHub basePath="/app/kalkulatory" />
    </>
  );
}
