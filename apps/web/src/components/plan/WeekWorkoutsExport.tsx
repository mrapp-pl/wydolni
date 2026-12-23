"use client";

import { useState } from "react";
import { parsePlanPaces } from "@wydolni/core/plan-paces";
import { planWeekWorkouts, type WeekPlanDay } from "@wydolni/core/week-workouts-plan";
import { writeZip } from "@wydolni/core/zip-store";
import { catalogCodeFromId, planDayKm, planDayOwnText, type PlanDayRow } from "@wydolni/data/plan";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { downloadBlob } from "@/lib/download";
import type { Athlete } from "./data";
import { isRaceDay } from "./PlanDayCard";

/** Plan rows of one week → input for `planWeekWorkouts` (skipped days count as rest). */
export function weekPlanDays(rows: readonly PlanDayRow[], athlete: Athlete): WeekPlanDay[] {
  return rows.map((row) => {
    const skipped = row.status === "skipped";
    return {
      date: row.day,
      isRace: isRaceDay(row),
      unitCode: skipped ? null : catalogCodeFromId(row.catalog_unit_id),
      title: skipped ? null : row.title,
      description: skipped ? null : row.description,
      paces: skipped ? null : parsePlanPaces(row.intensity),
      distanceKm: skipped ? 0 : planDayKm(row),
      t10k: athlete.zones.t10k,
      hrZones: athlete.zones.hr?.zones ?? null,
      level: athlete.level,
      target: "pace",
      ownText: planDayOwnText(row) !== null,
    };
  });
}

/**
 * Trening na zegarek na cały tydzień: kroki liczy core w przeglądarce, każdy plik FIT koduje serwer
 * (/api/workouts/fit — licencja FIT SDK nie pozwala wysłać SDK do przeglądarki), ZIP składamy lokalnie.
 */
export function WeekWorkoutsExport({ rows, athlete }: { rows: readonly PlanDayRow[]; athlete: Athlete }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const { items, skipped } = planWeekWorkouts(weekPlanDays(rows, athlete));
  if (items.length === 0) return null;
  const listed = skipped.filter((s) => s.reason === "unstructured").length;

  async function download() {
    setState("busy");
    try {
      const files: { name: string; bytes: Uint8Array }[] = [];
      for (const item of items) {
        const res = await fetch("/api/workouts/fit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(item.workout),
        });
        if (!res.ok) throw new Error(String(res.status));
        files.push({ name: item.filename, bytes: new Uint8Array(await res.arrayBuffer()) });
      }
      const zip = writeZip(files, { modified: new Date(`${items[0]!.date}T00:00:00Z`) });
      downloadBlob(new Blob([new Uint8Array(zip)], { type: "application/zip" }), `${items[0]!.date}-treningi-na-zegarek.zip`);
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col gap-1 print:hidden">
      <div className="flex">
        <Button variant="secondary" size="sm" onClick={download} loading={state === "busy"}>
          {state === "busy" ? t("plan.workout.exporting") : tp("plan.workout.week.export", items.length)}
        </Button>
      </div>
      {listed > 0 ? <p className="text-sm text-muted">{tp("plan.workout.week.unstructured", listed)}</p> : null}
      {state === "done" ? (
        <p className="text-sm text-muted" role="status">
          {t("plan.workout.week.done")}
        </p>
      ) : state === "error" ? (
        <p className="text-sm text-bad" role="alert">
          {t("plan.workout.error")}
        </p>
      ) : null}
    </div>
  );
}
