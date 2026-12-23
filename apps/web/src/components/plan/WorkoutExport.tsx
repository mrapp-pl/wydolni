"use client";

import { useState } from "react";
import { parsePlanPaces } from "@wydolni/core/plan-paces";
import { workoutFromPlanDay } from "@wydolni/core/workout";
import { catalogCodeFromId, planDayKm, planDayOwnText, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { downloadBlob, safeFileName } from "@/lib/download";
import type { Athlete } from "./data";

/**
 * Trening na zegarek: kroki liczy core w przeglądarce, plik FIT koduje serwer (/api/workouts/fit —
 * licencja FIT SDK), tu tylko pobranie wyniku. Cel odcinków: tempo ±3 s albo tętno (gdy są strefy).
 */
export function WorkoutExport({ row, athlete }: { row: PlanDayRow; athlete: Athlete }) {
  const hrZones = athlete.zones.hr?.zones ?? null;
  const [target, setTarget] = useState<"pace" | "hr">("pace");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const code = catalogCodeFromId(row.catalog_unit_id);
  const ownText = planDayOwnText(row) !== null;
  const workout = workoutFromPlanDay({
    unitCode: code,
    title: row.title,
    description: row.description,
    paces: parsePlanPaces(row.intensity),
    distanceKm: planDayKm(row),
    t10k: athlete.zones.t10k,
    hrZones,
    level: athlete.level,
    target,
    ownText,
  });
  // The session is described in the author's own words: say why there is no file instead of hiding the button.
  if (!workout) return ownText && planDayKm(row) > 0 ? <p className="max-w-prose text-sm text-muted">{t("plan.workout.ownText")}</p> : null;

  async function download() {
    if (!workout) return;
    setState("busy");
    try {
      const res = await fetch("/api/workouts/fit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(workout),
      });
      if (!res.ok) throw new Error(String(res.status));
      downloadBlob(await res.blob(), `${row.day}-${safeFileName(workout.name, "trening")}.fit`);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" onClick={download} loading={state === "busy"}>
          {state === "busy" ? t("plan.workout.exporting") : t("plan.workout.export")}
        </Button>
        {hrZones ? (
          <select
            aria-label={t("plan.workout.target")}
            value={target}
            onChange={(e) => setTarget(e.target.value as "pace" | "hr")}
            className="min-h-10 pointer-coarse:min-h-11 rounded-control border border-line-strong bg-surface px-3 text-sm text-ink focus-visible:border-accent focus-visible:outline-offset-0"
          >
            <option value="pace">
              {t("plan.workout.target")}: {t("plan.workout.targetPace")}
            </option>
            <option value="hr">
              {t("plan.workout.target")}: {t("plan.workout.targetHr")}
            </option>
          </select>
        ) : null}
      </div>
      <details className="text-sm text-muted">
        <summary className="min-h-11 cursor-pointer py-2 text-ink">{t("plan.workout.helpTitle")}</summary>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("plan.workout.helpGarmin")}</li>
          <li>{t("plan.workout.helpOthers")}</li>
          <li>{t("plan.workout.helpNote")}</li>
        </ul>
      </details>
      {state === "done" ? (
        <p className="text-sm text-muted" role="status">
          {t("plan.workout.done")}
        </p>
      ) : state === "error" ? (
        <p className="text-sm text-bad" role="alert">
          {t("plan.workout.error")}
        </p>
      ) : null}
    </div>
  );
}
