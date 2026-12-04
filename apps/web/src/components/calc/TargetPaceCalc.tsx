"use client";

import { useState } from "react";
import { evenSplits, formatDecimal, raceDistanceKm, solvePaceTimeDistance, targetPaceTable } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue } from "./fields";
import { NextStepPlan } from "./NextStepPlan";
import { ResultEmpty, ResultHero, ResultList, ResultTable } from "./results";

const BASE = { "5k": "calc.calculators.fiveTarget", "10k": "calc.calculators.tenTarget", hm: "calc.calculators.halfTarget", marathon: "calc.calculators.marathonTarget" } as const;

const PLACEHOLDER = { "5k": "common.placeholderTime5k", "10k": "common.placeholderTime10k", hm: "common.placeholderTimeHm", marathon: "common.placeholderTimeMarathon" } as const;

/** Co ile km pokazujemy międzyczasy (maraton: co 5 km, żeby tabela nie miała 43 wierszy). */
const SPLIT_STEP_KM = { "5k": 1, "10k": 1, hm: 1, marathon: 5 } as const;

/** Typowe czasy celu (s) — tabela „jakie tempo daje taki wynik”. */
const GOALS = {
  "5k": [20 * 60, 22 * 60 + 30, 25 * 60, 30 * 60, 35 * 60],
  "10k": [40 * 60, 45 * 60, 50 * 60, 55 * 60, 60 * 60, 70 * 60],
  hm: [90 * 60, 100 * 60, 105 * 60, 110 * 60, 120 * 60, 130 * 60],
  marathon: [180 * 60, 210 * 60, 225 * 60, 240 * 60, 270 * 60, 300 * 60],
} as const;

/** Stały dystans (5 km, 10 km, półmaraton lub maraton): czas celu → średnie tempo, prędkość i międzyczasy co km. Liczy @wydolni/core. */
export function TargetPaceCalc({ race = "5k" }: { race?: keyof typeof BASE }) {
  const [time, setTime] = useState("");
  const base = BASE[race];
  const timePlaceholder = t(PLACEHOLDER[race]);
  const km = raceDistanceKm(race);
  const timeSec = clockValue(time);
  const result = solvePaceTimeDistance({ solveFor: "pace", distanceKm: km, timeSeconds: timeSec });

  return (
    <CalcLayout
      inputs={
        <CalcField
          label={t(`${base}.timeLabel`)}
          hint={t(`${base}.timeHint`)}
          value={time}
          onChange={setTime}
          error={t(`${base}.timeError`)}
          valid={timeSec !== null}
          placeholder={timePlaceholder}
        />
      }
      result={
        <div className="flex flex-col gap-6">
          {result ? (
            <>
              <ResultHero label={t(`${base}.resultLabel`)} value={formatPace(result.paceSecPerKm)} unit={t("calc.common.perKm")} />
              <ResultList items={[{ label: t(`${base}.speedLabel`), value: formatDecimal(result.speedKmh, 1), unit: t("calc.common.kmh") }]} />
              <ResultTable
                caption={t(`${base}.splitsCaption`)}
                columns={[{ label: t(`${base}.colDistance`) }, { label: t(`${base}.colTime`), numeric: true }]}
                rows={evenSplits(km, result.timeSeconds, SPLIT_STEP_KM[race]).map((s, i, all) => [
                  i === all.length - 1 ? t(`${base}.finish`) : `${s.distanceKm} ${t("calc.common.km")}`,
                  formatDuration(s.elapsedSeconds),
                ])}
              />
              <NextStepPlan distanceKm={km} />
            </>
          ) : (
            <ResultEmpty text={t(`${base}.empty`)} />
          )}
          <ResultTable
            caption={t(`${base}.goalsCaption`)}
            columns={[{ label: t(`${base}.colGoal`) }, { label: t(`${base}.colPace`), numeric: true }, { label: t(`${base}.colSpeed`), numeric: true }]}
            rows={targetPaceTable(km, GOALS[race]).map((r) => [
              formatDuration(r.timeSeconds),
              `${formatPace(r.paceSecPerKm)} ${t("calc.common.perKm")}`,
              `${formatDecimal(r.speedKmh, 1)} ${t("calc.common.kmh")}`,
            ])}
          />
        </div>
      }
    />
  );
}
