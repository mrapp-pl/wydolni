"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { RUN_WALK_DISTANCES_KM, RUN_WALK_PACE_RANGE, runWalkPace, runWalkTime } from "@wydolni/core/run-walk-pace";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

const DISTANCE_LABELS = ["5 km", "10 km", "21,1 km", "42,2 km"] as const;

/** „Tempo marszobiegu”: tempo biegu i marszu + długości odcinków → średnie tempo i czasy na dystansach. Liczy @wydolni/core. */
export function RunWalkPaceCalc() {
  const base = "calc.calculators.runWalkPace";
  const [runPace, setRunPace] = useState("");
  const [walkPace, setWalkPace] = useState("");
  const [runSeg, setRunSeg] = useState("");
  const [walkSeg, setWalkSeg] = useState("");

  const runPaceS = paceValue(runPace, "km");
  const walkPaceS = paceValue(walkPace, "km");
  const seg = RUN_WALK_PACE_RANGE.segmentS;
  const runS = numberValue(runSeg, seg.min - 1, seg.max);
  const walkS = numberValue(walkSeg, seg.min - 1, seg.max);
  const input =
    runPaceS !== null && walkPaceS !== null && runS !== null && walkS !== null
      ? { runPaceSPerKm: runPaceS, walkPaceSPerKm: walkPaceS, runS, walkS }
      : null;
  const result = input ? runWalkPace(input) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.runPaceLabel`)} value={runPace} onChange={setRunPace} placeholder={t("calc.common.pacePlaceholder")} error={t("calc.common.errors.pace")} valid={runPaceS !== null} />
          <CalcField label={t(`${base}.walkPaceLabel`)} value={walkPace} onChange={setWalkPace} placeholder={t("calc.common.pacePlaceholder")} error={t("calc.common.errors.pace")} valid={walkPaceS !== null} />
          <CalcField label={t(`${base}.runSegLabel`)} hint={t(`${base}.segHint`)} value={runSeg} onChange={setRunSeg} error={t(`${base}.segError`)} valid={runS !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.walkSegLabel`)} hint={t(`${base}.segHint`)} value={walkSeg} onChange={setWalkSeg} error={t(`${base}.segError`)} valid={walkS !== null} inputMode="decimal" />
        </>
      }
      result={
        input && result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.averagePaceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.speed`), value: formatDecimal(result.speedKmh, 1), unit: "km/h" },
                { label: t(`${base}.cycle`), value: formatDecimal(result.cycleM, 0), unit: "m" },
                { label: t(`${base}.runShare`), value: `${result.runSharePct}%` },
              ]}
            />
            <ResultList
              items={RUN_WALK_DISTANCES_KM.map((km, i) => {
                const time = runWalkTime(input, km);
                return { label: DISTANCE_LABELS[i], value: time === null ? "—" : formatDuration(time) };
              })}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
