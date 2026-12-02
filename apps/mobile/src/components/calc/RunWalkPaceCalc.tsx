import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { RUN_WALK_DISTANCES_KM, RUN_WALK_PACE_RANGE, runWalkPace, runWalkTime } from "@wydolni/core/run-walk-pace";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { AppText } from "@/components/ui/AppText";
import { CalcInput, numberValue, paceValue, ResultEmpty, ResultHero, ResultRow } from "./parts";

// Wzór: apps/web/src/components/calc/RunWalkPaceCalc.tsx. Liczy wyłącznie runWalkPace / runWalkTime z @wydolni/core.

const DISTANCE_LABELS = ["5 km", "10 km", "21,1 km", "42,2 km"] as const;
const base = "calc.calculators.runWalkPace";

export function RunWalkPaceCalc() {
  const [runPace, setRunPace] = useState("");
  const [walkPace, setWalkPace] = useState("");
  const [runSeg, setRunSeg] = useState("");
  const [walkSeg, setWalkSeg] = useState("");

  const runPaceS = paceValue(runPace, "km");
  const walkPaceS = paceValue(walkPace, "km");
  const seg = RUN_WALK_PACE_RANGE.segmentS;
  // numberValue is exclusive of its lower bound, so shift by one to keep `seg.min` itself valid.
  const runS = numberValue(runSeg, seg.min - 1, seg.max);
  const walkS = numberValue(walkSeg, seg.min - 1, seg.max);
  const input =
    runPaceS !== null && walkPaceS !== null && runS !== null && walkS !== null
      ? { runPaceSPerKm: runPaceS, walkPaceSPerKm: walkPaceS, runS, walkS }
      : null;
  const result = input ? runWalkPace(input) : null;

  return (
    <>
      <Card>
        <CalcInput label={t(`${base}.runPaceLabel`)} hint={t("calc.mobile.paceHint")} value={runPace} onChange={setRunPace} error={t("calc.mobile.errors.pace")} valid={runPaceS !== null} />
        <CalcInput label={t(`${base}.walkPaceLabel`)} hint={t("calc.mobile.paceHint")} value={walkPace} onChange={setWalkPace} error={t("calc.mobile.errors.pace")} valid={walkPaceS !== null} />
        <CalcInput label={t(`${base}.runSegLabel`)} hint={t(`${base}.segHint`)} value={runSeg} onChange={setRunSeg} error={t(`${base}.segError`)} valid={runS !== null} keyboard="decimal" />
        <CalcInput label={t(`${base}.walkSegLabel`)} hint={t(`${base}.segHint`)} value={walkSeg} onChange={setWalkSeg} error={t(`${base}.segError`)} valid={walkS !== null} keyboard="decimal" />
      </Card>

      <Card accessibilityLiveRegion="polite">
        {input === null || result === null ? (
          <ResultEmpty text={t(`${base}.empty`)} />
        ) : (
          <>
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.averagePaceSPerKm)} unit={t("calc.common.perKm")} />
            <ResultRow first cells={[t(`${base}.speed`), `${formatDecimal(result.speedKmh, 1)} ${t("calc.common.kmh")}`]} />
            <ResultRow cells={[t(`${base}.cycle`), `${formatDecimal(result.cycleM, 0)} m`]} />
            <ResultRow cells={[t(`${base}.runShare`), `${result.runSharePct}%`]} />
            <AppText variant="label">{t(`${base}.timesTitle`)}</AppText>
            {RUN_WALK_DISTANCES_KM.map((km, i) => {
              const time = runWalkTime(input, km);
              return <ResultRow key={km} first={i === 0} cells={[DISTANCE_LABELS[i], time === null ? "—" : formatDuration(time)]} />;
            })}
          </>
        )}
      </Card>
    </>
  );
}
