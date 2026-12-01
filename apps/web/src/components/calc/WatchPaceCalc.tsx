"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { watchPace, WATCH_RANGE } from "@wydolni/core/watch-pace";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** „Tempo na zegarku GPS”: dystans oficjalny + czas celu + nadwyżka zegarka (%) → tempo, które ma pokazywać zegarek. Liczy @wydolni/core. */
export function WatchPaceCalc() {
  const base = "calc.calculators.watchPace";
  const [distance, setDistance] = useState<DistanceValue>({ choice: "marathon", custom: "" });
  const [goal, setGoal] = useState("");
  const [extra, setExtra] = useState("");

  const km = distanceKm(distance, "km");
  const goalS = clockValue(goal);
  const pctRaw = parseDecimal(extra);
  const pct = pctRaw !== null && pctRaw >= WATCH_RANGE.overshootPct.min && pctRaw <= WATCH_RANGE.overshootPct.max ? pctRaw : null;
  const result = km !== null && goalS !== null && pct !== null ? watchPace(km, goalS, pct) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField value={distance} onChange={setDistance} />
          <TimeField label={t(`${base}.goalLabel`)} value={goal} onChange={setGoal} />
          <CalcField label={t(`${base}.extraLabel`)} hint={t(`${base}.extraHint`)} value={extra} onChange={setExtra} error={t(`${base}.extraError`)} valid={pct !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.watchPaceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.officialPace`), value: formatPace(result.officialPaceSPerKm), unit: "/km" },
                { label: t(`${base}.watchDistance`), value: formatDecimal(result.watchDistanceKm, 2), unit: t("calc.common.km") },
              ]}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
