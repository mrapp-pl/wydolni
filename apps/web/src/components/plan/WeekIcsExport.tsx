"use client";

import { useState } from "react";
import { isModuleOn } from "@wydolni/core/app-modules";
import type { StrengthIcsLabels } from "@wydolni/core/strength-ics";
import type { PlanDayRow } from "@wydolni/data/plan";
import { planRangeToIcs } from "@wydolni/data/plan-ics";
import { strengthIcsEvents } from "@wydolni/data/strength-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { getStore } from "@/lib/data";
import { downloadBlob } from "@/lib/download";
import { useModules } from "@/lib/modules";

export const strengthIcsLabels: StrengthIcsLabels = {
  summary: (label, count) => t("strength.calendar.icsSummary", { label, count }),
};

/**
 * "Add week to calendar (.ics)" for the visible plan week (parity with the phone).
 * The file is built in the browser from the rows already on screen, plus dated strength sessions when the strength
 * module is on (#2097); nothing is uploaded.
 */
export function WeekIcsExport({ rows, from, to }: { rows: readonly PlanDayRow[]; from: string; to: string }) {
  const [state, setState] = useState<"idle" | "empty" | "error">("idle");
  const strengthOn = isModuleOn(useModules(), "strength");

  async function download() {
    try {
      const strength = strengthOn ? await strengthIcsEvents(getStore(), { from, to }, strengthIcsLabels) : [];
      const built = planRangeToIcs(rows, { from, to }, t("races.ical.planCalendarName"), new Date(), strength);
      if (!built) {
        setState("empty");
        return;
      }
      downloadBlob(new Blob([built.ics], { type: "text/calendar;charset=utf-8" }), `wydolni-plan-${from}.ics`);
      setState("idle");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col gap-1 print:hidden">
      <div className="flex">
        <Button variant="secondary" size="sm" onClick={() => void download()}>
          {t("plan.week.ics.share")}
        </Button>
      </div>
      {state === "empty" ? (
        <p className="text-sm text-muted" role="status">
          {t("plan.week.ics.empty")}
        </p>
      ) : state === "error" ? (
        <p className="text-sm text-bad" role="alert">
          {t("plan.week.ics.error")}
        </p>
      ) : null}
    </div>
  );
}
