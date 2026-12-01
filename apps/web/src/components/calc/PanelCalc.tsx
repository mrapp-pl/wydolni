import { t } from "@wydolni/ui-tokens/i18n";
import { BackToMore } from "@/components/plan/BackToMore";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { CalcTabs } from "./CalcIndex";
import { CalcWidget } from "./CalcWidget";
import { MethodLink } from "./MethodLink";
import type { CalcEntry } from "./registry";

/** Kalkulator w panelu: nazwa, pasek przełączania i sam kalkulator. Opis metody jest na stronie publicznej. */
export function PanelCalc({ entry }: { entry: CalcEntry }) {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("panel.calculators.title")} />
      <CalcTabs basePath="/app/kalkulatory" current={entry.id} />
      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-ink">{t(`calc.calculators.${entry.id}.name`)}</h2>
        <CalcWidget id={entry.id} />
      </Card>
      <MethodLink slug={entry.slug} />
    </>
  );
}
