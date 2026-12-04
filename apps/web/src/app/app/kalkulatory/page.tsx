import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcHub } from "@/components/calc/CalcHub";
import { CalcMoreGroup } from "@/components/calc/CalcMoreGroup";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("panel.calculators.title") };

/** „Kalkulatory” w panelu: ten sam hub co na stronie publicznej (cele, polecane, ostatnio używane), linki do /app/kalkulatory/<slug>. */
export default function CalculatorsPage() {
  return (
    <PanelPage title={t("panel.calculators.title")} lead={t("calc.index.panelLead")} backToMore>
      <CalcHub basePath="/app/kalkulatory" />
      <CalcMoreGroup />
    </PanelPage>
  );
}
