import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { CoachPlansLine } from "@/components/plan/CoachPlansLine";
import { EmptyState } from "@/components/ui/EmptyState";

/** Pusty tydzień planu: oprócz „Dodaj trening” prowadzi do kreatora planu na cel (jedna rekomendowana droga). */
export function WeekEmpty() {
  return (
    <EmptyState
      icon="plan"
      text={t("plan.week.empty")}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <CoachPlansLine />
          <ButtonLink href="/plan-na-cel" size="sm">
            {t("plan.week.emptyGoal")}
          </ButtonLink>
          <ButtonLink href="/kalkulatory/wyzwanie-4-tygodnie#stale-terminy" size="sm" variant="secondary">
            {t("plan.week.emptySlots")}
          </ButtonLink>
        </div>
      }
    />
  );
}
