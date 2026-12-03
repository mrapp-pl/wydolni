"use client";

import { useState } from "react";
import { backyardPlan, isBackyardIssue, BACKYARD_DEFAULT_LOOP_KM, BACKYARD_MAX_LOOPS, BACKYARD_MAX_LOOP_KM } from "@wydolni/core/backyard";
import { formatDistance } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, clockValue, numberValue } from "./fields";
import { ResultEmpty, ResultNote, ResultTable } from "./results";

/** Backyard ultra: pace, rest per loop and distance after N loops. Liczy @wydolni/core, bez zapisu danych. */
export function BackyardTool() {
  const [km, setKm] = useState(String(BACKYARD_DEFAULT_LOOP_KM).replace(".", ","));
  const [time, setTime] = useState("50:00");
  const [loops, setLoops] = useState("24");

  const loopKm = numberValue(km, 0, BACKYARD_MAX_LOOP_KM);
  const loopSeconds = clockValue(time);
  const loopCount = numberValue(loops, 0, BACKYARD_MAX_LOOPS);
  const result = loopKm !== null && loopSeconds !== null && loopCount !== null ? backyardPlan({ loopKm, loopSeconds, loops: Math.round(loopCount) }) : null;
  const plan = result && !isBackyardIssue(result) ? result : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl gap-3 sm:grid-cols-3">
        <CalcField label={t("calc.backyard.km")} value={km} onChange={setKm} error={t("calc.backyard.kmError")} valid={loopKm !== null} inputMode="decimal" />
        <CalcField label={t("calc.backyard.time")} value={time} onChange={setTime} hint={t("calc.backyard.timeHint")} placeholder={t("calc.common.timePlaceholder")} error={t("calc.backyard.timeError")} valid={loopSeconds !== null} />
        <CalcField label={t("calc.backyard.loops")} value={loops} onChange={setLoops} error={t("calc.backyard.loopsError")} valid={loopCount !== null} inputMode="numeric" />
      </div>
      {plan ? (
        <div className="flex max-w-xl flex-col gap-3">
          <ResultNote>
            {plan.fits
              ? t("calc.backyard.summary", { pace: formatPace(plan.paceSPerKm), rest: formatDuration(plan.restSeconds) })
              : t("calc.backyard.noRest")}
          </ResultNote>
          <ResultTable
            label={t("calc.backyard.tableLabel")}
            columns={[{ label: t("calc.backyard.colWhat") }, { label: t("calc.backyard.colValue"), numeric: true }]}
            rows={[
              [t("calc.backyard.rowPace"), `${formatPace(plan.paceSPerKm)}${t("calc.common.perKm")}`],
              [t("calc.backyard.rowRest"), plan.fits ? formatDuration(plan.restSeconds) : "—"],
              [t("calc.backyard.rowTotal", { loops: plan.loops }), `${formatDistance(plan.totalKm, 2)} ${t("calc.common.km")}`],
              [t("calc.backyard.rowLast"), formatDuration(plan.lastFinishSeconds)],
            ]}
          />
        </div>
      ) : (
        <ResultEmpty text={t("calc.backyard.empty")} />
      )}
    </div>
  );
}
