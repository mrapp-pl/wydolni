import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelCalc } from "@/components/calc/PanelCalc";
import { CALCULATORS } from "@/components/calc/registry";

export const metadata: Metadata = { title: t("panel.calculators.title") };

/** „Kalkulatory” w panelu otwierają od razu pierwszy kalkulator (tempo); resztę przełącza pasek nad nim. */
export default function CalculatorsPage() {
  return <PanelCalc entry={CALCULATORS[0]!} />;
}
