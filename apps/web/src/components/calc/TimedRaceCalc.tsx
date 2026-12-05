"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { timedRaceDistance, TIMED_RACE_RANGE } from "@wydolni/core/timed-race";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, numberValue, PaceField, paceValue, TimeField } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

const CHECKPOINT_KEYS = { 0.25: "quarter", 0.5: "half", 0.75: "threeQuarters", 1: "full" } as const;

/** „Bieg na czas”: czas biegu, tempo startowe, zwalnianie i postoje → dystans. Liczy @wydolni/core. */
export function TimedRaceCalc() {
  const base = "calc.calculators.timedRace";
  const [duration, setDuration] = useState("");
  const [pace, setPace] = useState("");
  const [fade, setFade] = useState("0");
  const [stops, setStops] = useState("0");

  const durationRaw = clockValue(duration);
  const durationS = durationRaw !== null && durationRaw >= TIMED_RACE_RANGE.durationS.min && durationRaw <= TIMED_RACE_RANGE.durationS.max ? durationRaw : null;
  const paceS = paceValue(pace, "km");
  const fadeS = numberValue(fade, TIMED_RACE_RANGE.fadeSPerKmPer5Km.min, TIMED_RACE_RANGE.fadeSPerKmPer5Km.max);
  const stopsP = numberValue(stops, TIMED_RACE_RANGE.stoppedPercent.min, TIMED_RACE_RANGE.stoppedPercent.max);
  const result = durationS !== null && paceS !== null && fadeS !== null && stopsP !== null ? timedRaceDistance(durationS, paceS, fadeS, stopsP) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <TimeField label={t(`${base}.durationLabel`)} hint={t(`${base}.durationHint`)} value={duration} onChange={setDuration} />
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.fadeLabel`)} hint={t(`${base}.fadeHint`)} value={fade} onChange={setFade} error={t(`${base}.fadeError`)} valid={fadeS !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.stopsLabel`)} hint={t(`${base}.stopsHint`)} value={stops} onChange={setStops} error={t(`${base}.stopsError`)} valid={stopsP !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(result.distanceKm, 2)} unit="km" />
            <ResultList
              items={[
                { label: t(`${base}.moving`), value: formatDuration(result.movingSeconds) },
                { label: t(`${base}.average`), value: formatPace(result.averagePaceSPerKm), unit: "/km" },
                { label: t(`${base}.last`), value: formatPace(result.lastKmPaceSPerKm), unit: "/km" },
                { label: t(`${base}.noFade`), value: formatDecimal(result.distanceWithoutFadeKm, 2), unit: "km" },
              ]}
            />
            <p className="text-md font-semibold text-ink">{t(`${base}.checkpoints`)}</p>
            <ResultList
              items={result.checkpoints.map((c) => ({
                label: t(`${base}.${CHECKPOINT_KEYS[c.fraction as keyof typeof CHECKPOINT_KEYS]}`),
                value: formatDecimal(c.distanceKm, 2),
                unit: "km",
              }))}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
