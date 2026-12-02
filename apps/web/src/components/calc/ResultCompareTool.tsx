"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { compareResults } from "@wydolni/core/result-compare";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, DistanceField, clockValue, distanceKm, type DistanceChoice, type DistanceValue } from "./fields";
import { ResultEmpty, ResultNote, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

/** Porównanie dwóch wyników na jednym dystansie: różnica, zmiana w % i tempo. Liczy @wydolni/core. */
export function ResultCompareTool() {
  const base = "calc.resultCompare";
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [timeA, setTimeA] = useState("");
  const [timeB, setTimeB] = useState("");

  useLinkState("resultCompare", (s) => {
    setDistance({ choice: s.distance as DistanceChoice, custom: s.distanceCustom ?? "" });
    setTimeA(s.timeA ?? "");
    setTimeB(s.timeB ?? "");
  });

  const km = distanceKm(distance, "km");
  const secA = clockValue(timeA);
  const secB = clockValue(timeB);
  const result = km !== null && secA !== null && secB !== null ? compareResults(km, secA, secB) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl items-start gap-3 sm:grid-cols-3">
        <DistanceField label={t(`${base}.distance`)} value={distance} onChange={setDistance} />
        <CalcField label={t(`${base}.timeA`)} value={timeA} onChange={setTimeA} placeholder={t(`${base}.timeHint`)} error={t(`${base}.timeError`)} valid={timeA === "" || secA !== null} />
        <CalcField label={t(`${base}.timeB`)} value={timeB} onChange={setTimeB} placeholder={t(`${base}.timeHint`)} error={t(`${base}.timeError`)} valid={timeB === "" || secB !== null} />
      </div>
      {result ? (
        <div className="flex max-w-md flex-col gap-3">
          <ResultNote tone="warn">
            {result.verdict === "equal"
              ? t(`${base}.equal`)
              : t(`${base}.${result.verdict}`, {
                  diff: formatDuration(Math.abs(result.diffSeconds)),
                  percent: formatDecimal(Math.abs(result.changePercent), 1),
                  pace: formatDuration(Math.abs(result.paceDiffSeconds)),
                })}
          </ResultNote>
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[{ label: t(`${base}.colResult`) }, { label: t(`${base}.colTime`), numeric: true }, { label: t(`${base}.colPace`), numeric: true }]}
            rows={[
              [t(`${base}.rowA`), formatDuration(result.secondsA), formatPace(result.paceA)],
              [t(`${base}.rowB`), formatDuration(result.secondsB), formatPace(result.paceB)],
            ]}
          />
          <ShareResult id="resultCompare" state={{ distance: distance.choice, distanceCustom: distance.custom, timeA, timeB }} />
        </div>
      ) : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
