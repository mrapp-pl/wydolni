import { goalDistanceParam } from "@wydolni/core/goal-ics";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";

/** Jedna rekomendowana akcja pod wynikiem: „Plan na cel” z dystansem z kalkulatora (gdy to 5 km, 10 km albo półmaraton). */
export function NextStepPlan({ distanceKm }: { distanceKm: number | null }) {
  const goal = distanceKm === null ? null : goalDistanceParam(distanceKm);
  return (
    <div className="flex flex-col items-start gap-1">
      <ButtonLink href={goal ? `/plan-na-cel?cel=${goal}` : "/plan-na-cel"} variant="secondary">
        {t("calc.common.nextPlan")}
      </ButtonLink>
      <p className="text-sm text-muted">{t("calc.common.nextPlanLead")}</p>
    </div>
  );
}
