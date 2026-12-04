"use client";

import { useState } from "react";
import { hybridSplits, HYBRID_TIME_RANGE_S, type HybridStrategy } from "@wydolni/core/hybrid-race";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, Segmented, clockValue } from "./fields";
import { ResultEmpty, ResultNote, ResultTable } from "./results";

/** Hybrid race planner: target time + strategy → 8 x (1 km run + station + transition). Illustrative weights; liczy @wydolni/core. */
export function HybridRaceTool() {
  const base = "calc.hybrid";
  const [time, setTime] = useState("");
  const [strategy, setStrategy] = useState<HybridStrategy>("even");
  const seconds = clockValue(time);
  const inRange = seconds !== null && seconds >= HYBRID_TIME_RANGE_S.min && seconds <= HYBRID_TIME_RANGE_S.max;
  const rows = seconds !== null && inRange ? hybridSplits(seconds, strategy) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl items-start gap-3 sm:grid-cols-2 print:hidden">
        <CalcField label={t(`${base}.time`)} hint={t(`${base}.timeHint`)} value={time} onChange={setTime} placeholder={t("calc.common.timePlaceholder")} error={t(`${base}.timeError`)} valid={time === "" || inRange} />
        <Segmented
          label={t(`${base}.strategy`)}
          value={strategy}
          onChange={setStrategy}
          options={[
            { value: "even", label: t(`${base}.even`) },
            { value: "positive", label: t(`${base}.positive`) },
            { value: "negative", label: t(`${base}.negative`) },
          ]}
        />
      </div>
      {rows ? (
        <div className="flex flex-col gap-3">
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[
              { label: t(`${base}.colSegment`) },
              { label: t(`${base}.colRun`), numeric: true },
              { label: t(`${base}.colPace`), numeric: true },
              { label: t(`${base}.colStation`), numeric: true },
              { label: t(`${base}.colTransition`), numeric: true },
              { label: t(`${base}.colElapsed`), numeric: true },
            ]}
            rows={rows.map((r) => [
              <span key="s" className="font-medium">{r.index}</span>,
              formatDuration(r.runSeconds),
              formatPace(r.runPaceSPerKm),
              formatDuration(r.stationSeconds),
              formatDuration(r.transitionSeconds),
              <span key="e" className="font-semibold">{formatDuration(r.elapsedSeconds)}</span>,
            ])}
          />
          <ResultNote>{t(`${base}.note`)}</ResultNote>
        </div>
      ) : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
