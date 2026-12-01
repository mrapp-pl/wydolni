"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { distanceGoal, DISTANCE_GOAL_RANGE } from "@wydolni/core/distance-goal";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Number from a field within [min, max]; null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Kiedy dobiegnę do celu w km”: cel + dotychczasowy przebieg + km w tygodniu → tygodnie do celu. Liczy @wydolni/core. */
export function DistanceGoalCalc() {
  const base = "calc.calculators.distanceGoal";
  const R = DISTANCE_GOAL_RANGE;
  const [goal, setGoal] = useState("");
  const [done, setDone] = useState("0");
  const [weekly, setWeekly] = useState("");

  const goalN = rangedNumber(goal, R.goalKm.min, R.goalKm.max);
  const doneN = rangedNumber(done, R.doneKm.min, R.doneKm.max);
  const weeklyN = rangedNumber(weekly, R.weeklyKm.min, R.weeklyKm.max);
  const r = goalN !== null && doneN !== null && weeklyN !== null ? distanceGoal(goalN, doneN, weeklyN) : null;
  const doneError = doneN !== null && goalN !== null && doneN > goalN ? t(`${base}.doneAboveGoal`) : t(`${base}.doneError`);

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.goalLabel`)} hint={t(`${base}.goalHint`)} value={goal} onChange={setGoal} error={t(`${base}.goalError`)} valid={goalN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.doneLabel`)} hint={t(`${base}.doneHint`)} value={done} onChange={setDone} error={doneError} valid={doneN !== null && (goalN === null || doneN <= goalN)} inputMode="decimal" />
          <CalcField label={t(`${base}.weeklyLabel`)} hint={t(`${base}.weeklyHint`)} value={weekly} onChange={setWeekly} error={t(`${base}.weeklyError`)} valid={weeklyN !== null} inputMode="decimal" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.weeks, 0)} unit={t(`${base}.weeksUnit`)} />
            <ResultList
              items={[
                { label: t(`${base}.remaining`), value: formatDecimal(r.remainingKm, 1), unit: "km" },
                { label: t(`${base}.percent`), value: formatDecimal(r.percentDone, 0), unit: "%" },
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
