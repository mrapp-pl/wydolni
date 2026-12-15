"use client";

import { useState } from "react";
import type { PlanDayRow } from "@wydolni/data/plan";
import { planRangeToIcs } from "@wydolni/data/plan-ics";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { downloadBlob } from "@/lib/download";

/**
 * "Add week to calendar (.ics)" for the visible plan week (parity with the phone).
 * The file is built in the browser from the rows already on screen; nothing is uploaded.
 */
export function WeekIcsExport({ rows, from, to }: { rows: readonly PlanDayRow[]; from: string; to: string }) {
  const [state, setState] = useState<"idle" | "empty" | "error">("idle");

  function download() {
    try {
      const built = planRangeToIcs(rows, { from, to }, t("races.ical.planCalendarName"), new Date());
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
        <Button variant="secondary" size="sm" onClick={download}>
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
