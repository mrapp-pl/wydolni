"use client";

import type { AdaptChange } from "@wydolni/core/plan-adapt";
import type { PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { useSave } from "@/components/ui/useSave";
import { applyChanges } from "./adapt";

/**
 * Saves a proposed plan change. `applyChanges` refuses the proposal when the plan changed since it was read (e.g. a
 * coach edited a day); then `reload` fetches the current plan, so the proposal is counted again, and `error` is shown.
 */
export function useApplyChanges(reload: () => void) {
  const save = useSave();
  /** Number of changed days, or null when nothing was saved. */
  async function apply(changes: readonly AdaptChange[], rows: readonly PlanDayRow[]): Promise<number | null> {
    let count: number | null = null;
    const ok = await save.run(async () => {
      count = await applyChanges(changes, rows);
    });
    if (!ok) reload();
    return count;
  }
  const error = save.error ? (
    <p role="alert" className="text-sm text-bad">
      {t("plan.adapt.applyError")}
    </p>
  ) : null;
  return { apply, busy: save.busy, error };
}
