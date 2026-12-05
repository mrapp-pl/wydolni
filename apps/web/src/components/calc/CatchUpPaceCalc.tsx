"use client";

import { useState } from "react";
import { catchUpPace } from "@wydolni/core/catch-up-pace";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** „Tempo na resztę trasy”: cel, dystans, czas i kilometr → tempo potrzebne do mety. Liczy @wydolni/core. */
export function CatchUpPaceCalc() {
  const base = "calc.calculators.catchUpPace";
  const [goal, setGoal] = useState("");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "custom", custom: "" });
  const [elapsed, setElapsed] = useState("");
  const [reached, setReached] = useState("");

  const km = distanceKm(distance, "km");
  const goalS = clockValue(goal);
  const elapsedS = clockValue(elapsed);
  const reachedKm = parseDecimal(reached);
  const reachedValid = reachedKm !== null && reachedKm >= 0 && (km === null || reachedKm <= km);
  const result = km !== null && goalS !== null && elapsedS !== null && reachedValid ? catchUpPace(goalS, km, elapsedS, reachedKm) : null;

  let content;
  if (!result) {
    content = <ResultEmpty text={t(`${base}.empty`)} />;
  } else if (result.status === "finished") {
    content = <ResultEmpty text={t(`${base}.finished`)} />;
  } else if (result.status === "pastGoal") {
    content = <ResultEmpty text={t(`${base}.pastGoal`)} />;
  } else {
    const gap = Math.round(result.gapSecPerKm!);
    content = (
      <div className="flex flex-col gap-4">
        <ResultHero
          label={t(`${base}.result`)}
          value={formatPace(Math.round(result.requiredPaceSecPerKm!))}
          unit={t("calc.common.perKm")}
          note={t(result.realistic ? `${base}.realistic` : `${base}.unrealistic`)}
        />
        <ResultList
          items={[
            { label: t(`${base}.remaining`), value: `${formatDecimal(result.remainingKm, 2)} km` },
            { label: t(`${base}.remainingTime`), value: formatDuration(Math.round(result.remainingSeconds)) },
            { label: t(`${base}.planned`), value: formatPace(Math.round(result.plannedPaceSecPerKm)), unit: t("calc.common.perKm") },
            ...(gap !== 0 ? [{ label: t(gap < 0 ? `${base}.fasterBy` : `${base}.slowerBy`), value: t(`${base}.secPerKm`, { value: String(Math.abs(gap)) }) }] : []),
          ]}
        />
      </div>
    );
  }

  return (
    <CalcLayout
      inputs={
        <>
          <TimeField label={t(`${base}.goalLabel`)} value={goal} onChange={setGoal} />
          <DistanceField value={distance} onChange={setDistance} />
          <CalcField
            label={t(`${base}.reachedLabel`)}
            hint={t(`${base}.reachedHint`)}
            value={reached}
            onChange={setReached}
            error={t(`${base}.reachedError`)}
            valid={reached.trim() === "" || reachedValid}
            inputMode="decimal"
          />
          <TimeField label={t(`${base}.elapsedLabel`)} value={elapsed} onChange={setElapsed} />
        </>
      }
      result={content}
    />
  );
}
