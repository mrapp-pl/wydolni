"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { midRaceAdjust } from "@wydolni/core/predict";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";
import { ShareResult, useLinkState } from "./share";

/** Kilometr pomiaru: 0 jest dozwolone (start), puste i błędne to null. */
export function atKmValue(text: string): number | null {
  if (text.trim() === "") return null;
  const n = parseDecimal(text);
  return n !== null && n >= 0 ? n : null;
}

/** „Na trasie”: cel, dystans, kilometr i czas z zegarka → różnica wobec planu, tempo do mety, cele A/B/C. */
export function MidRaceCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "hm", custom: "" });
  const [goal, setGoal] = useState("");
  const [atKm, setAtKm] = useState("");
  const [elapsed, setElapsed] = useState("");

  useLinkState("midRace", (s) => {
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setGoal(s.goal ?? "");
    setAtKm(s.atKm ?? "");
    setElapsed(s.elapsed ?? "");
  });

  const km = distanceKm(distance, "km");
  const goalS = clockValue(goal);
  const at = atKmValue(atKm);
  // „0” na zegarku to poprawny czas tylko na starcie; parseClock zwraca null dla pustego pola.
  const elapsedS = elapsed.trim() === "" && at === 0 ? 0 : clockValue(elapsed);
  const filled = goal.trim() !== "" || atKm.trim() !== "" || elapsed.trim() !== "";
  const ready = km !== null && goalS !== null && at !== null && elapsedS !== null;
  const r = ready ? midRaceAdjust({ distanceKm: km, goalS, atKm: at, elapsedS }) : null;

  const deltaText =
    r === null ? "" : r.deltaS === 0 ? t("calc.calculators.midRace.even") : r.deltaS > 0 ? t("calc.calculators.midRace.behind", { value: formatDuration(r.deltaS) }) : t("calc.calculators.midRace.ahead", { value: formatDuration(-r.deltaS) });
  const perKm = t("calc.common.perKm");

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField value={distance} onChange={setDistance} />
          <TimeField label={t("calc.calculators.midRace.goal")} value={goal} onChange={setGoal} />
          <CalcField
            label={t("calc.calculators.midRace.atKm")}
            hint={t("calc.calculators.midRace.atKmHint")}
            value={atKm}
            onChange={setAtKm}
            error={t("calc.calculators.midRace.atKmError")}
            valid={at !== null && (km === null || at <= km)}
            inputMode="decimal"
          />
          <TimeField label={t("calc.calculators.midRace.elapsed")} value={elapsed} onChange={setElapsed} />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t("calc.calculators.midRace.delta")} value={deltaText} />
            <ShareResult id="midRace" state={{ distance: distance.choice, distanceCustom: distance.custom, goal, atKm, elapsed }} />
            {r.goalMissed ? <ResultNote tone="warn">{t("calc.calculators.midRace.missed")}</ResultNote> : null}
            {r.chaseRisk ? <ResultNote tone="warn">{t("calc.calculators.midRace.chaseRisk")}</ResultNote> : null}
            <ResultList
              items={[
                { label: t("calc.calculators.midRace.remaining"), value: formatDecimal(r.remainingKm, 1), unit: t("calc.common.km") },
                ...(r.currentPaceSPerKm !== null ? [{ label: t("calc.calculators.midRace.paceNow"), value: formatPace(r.currentPaceSPerKm), unit: perKm }] : []),
                ...(r.requiredPaceSPerKm !== null ? [{ label: t("calc.calculators.midRace.paceRequired"), value: formatPace(r.requiredPaceSPerKm), unit: perKm }] : []),
                { label: t("calc.calculators.midRace.scenarioA"), value: formatDuration(r.holdPaceFinishS) },
                { label: t("calc.calculators.midRace.scenarioB"), value: formatDuration(r.fatigueFinishS) },
                { label: t("calc.calculators.midRace.scenarioC"), value: formatDuration(r.goalFinishS) },
              ]}
            />
            <ResultNote>{t("calc.calculators.midRace.info")}</ResultNote>
          </div>
        ) : filled && ready ? (
          <ResultNote>{t("calc.calculators.midRace.notReady")}</ResultNote>
        ) : (
          <ResultEmpty text={t("calc.calculators.midRace.empty")} />
        )
      }
    />
  );
}
