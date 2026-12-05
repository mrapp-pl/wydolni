"use client";

import { useState } from "react";
import { pairGap } from "@wydolni/core/pair-gap";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, DistanceField, distanceKm, paceValue, type DistanceValue } from "./fields";
import { ResultEmpty, ResultNote, ResultTable } from "./results";

/** Two runners, two paces, one distance: finish gap and the head start that evens it out. Computed by @wydolni/core. */
export function PairGapTool() {
  const base = "calc.pairGap";
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [paceA, setPaceA] = useState("");
  const [paceB, setPaceB] = useState("");

  const km = distanceKm(distance, "km");
  const a = paceValue(paceA, "km");
  const b = paceValue(paceB, "km");
  const result = km !== null && a !== null && b !== null ? pairGap(km, a, b) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl items-start gap-3 sm:grid-cols-3">
        <DistanceField label={t(`${base}.distance`)} value={distance} onChange={setDistance} />
        <CalcField label={t(`${base}.paceFast`)} value={paceA} onChange={setPaceA} placeholder={t(`${base}.paceHint`)} error={t(`${base}.paceError`)} valid={paceA === "" || a !== null} />
        <CalcField label={t(`${base}.paceSlow`)} value={paceB} onChange={setPaceB} placeholder={t(`${base}.paceHint`)} error={t(`${base}.paceError`)} valid={paceB === "" || b !== null} />
      </div>
      {result && km !== null ? (
        <div className="flex max-w-md flex-col gap-3">
          {result.verdict === "same" ? (
            <ResultNote tone="warn">{t(`${base}.same`)}</ResultNote>
          ) : (
            <ResultNote tone="warn">
              {t(`${base}.result`, { time: formatDuration(result.finishGapSeconds), meters: String(result.distanceGapMeters) })}{" "}
              {t(`${base}.headStart`, { time: formatDuration(result.finishGapSeconds), meters: String(result.distanceGapMeters) })}
            </ResultNote>
          )}
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[{ label: t(`${base}.colWho`) }, { label: t(`${base}.colPace`), numeric: true }, { label: t(`${base}.colFinish`), numeric: true }]}
            rows={[
              [t(`${base}.rowFast`), formatPace(result.fastPace), formatDuration(Math.round(km * result.fastPace))],
              [t(`${base}.rowSlow`), formatPace(result.slowPace), formatDuration(Math.round(km * result.slowPace))],
            ]}
          />
        </div>
      ) : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
