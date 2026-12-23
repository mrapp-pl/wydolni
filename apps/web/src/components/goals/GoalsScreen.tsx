"use client";

import { GOAL_KIND_DB } from "@wydolni/data/goals";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { useReloadOnConsentChange } from "@/components/legal/useReloadOnConsentChange";
import { useLocalData } from "@/components/plan/data";
import { Loading } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { HabitsManager } from "./Habits";
import { loadGoals, weightGoalView } from "./model";
import { SimpleGoals } from "./SimpleGoals";
import { GoalsFootnote } from "./ui";
import { WeightGoalCard } from "./WeightGoalCard";

/**
 * Cele. Cel wagowy oraz kroki i sen opierają się na Danych o zdrowiu — bez zgody `health_data` karta wagi pokazuje
 * bramkę, a z celów prostych zostają km/tydz. i czas na start (z dziennika i planu). Nawyki bez zmian.
 */
export function GoalsScreen() {
  const { data, today, error, reload } = useLocalData(loadGoals);
  const { states } = useConsents();
  useReloadOnConsentChange(states, reload);
  if (!data || !today || !states) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="cards" />;
  const health = states.health_data.granted;
  const weightRow = data.active.find((g) => g.kind === GOAL_KIND_DB.weight) ?? null;
  const view = weightGoalView(weightRow, data.data, today, data.week);

  return (
    <>
      <div>
        <ButtonLink href="/app/trendy" variant="secondary">
          {t("goals.openTrends")}
        </ButtonLink>
      </div>
      <ConsentGate purpose="health_data">
        <WeightGoalCard view={view} data={data.data} week={data.week} today={today} onChanged={reload} />
      </ConsentGate>
      <div className="grid gap-4 wide:grid-cols-2">
        <SimpleGoals goals={data} today={today} onChanged={reload} health={health} />
        <HabitsManager habits={data.habits} today={today} onChanged={reload} />
      </div>
      <GoalsFootnote />
    </>
  );
}
