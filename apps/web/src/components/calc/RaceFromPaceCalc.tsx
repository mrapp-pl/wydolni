"use client";

import { useState } from "react";
import { clockAfter, parseTimeOfDay, raceDistanceKm, raceTimeFromPace } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultTable } from "./results";

const BASE = {
  marathon: "calc.calculators.marathonPace",
  hm: "calc.calculators.halfPace",
  "10k": "calc.calculators.tenPace",
  "5k": "calc.calculators.fivePace",
  "15k": "calc.calculators.fifteenPace",
  "30k": "calc.calculators.thirtyPace",
  "20k": "calc.calculators.twentyPace",
} as const;

type PaceRace = keyof typeof BASE;

/** 15 i 20 km nie są dystansami startowymi z listy core (nie wchodzą do prognoz), więc dystans podajemy tu. */
const EXTRA_KM = { "15k": 15, "20k": 20 } as const;

function distanceOf(race: PaceRace): number {
  return race === "15k" || race === "20k" ? EXTRA_KM[race] : raceDistanceKm(race);
}

/** Czas na dystansie startowym przy zadanym tempie — jedna komponenta dla maratonu, półmaratonu i 10 km. */
export function RaceFromPaceCalc({ race }: { race: PaceRace }) {
  const [pace, setPace] = useState("");
  const [start, setStart] = useState("");
  const paceSec = paceValue(pace, "km");
  const startSec = parseTimeOfDay(start);
  // 10 km: międzyczasy co 1 km, dłuższe dystanse co 5 km
  const result = paceSec !== null ? raceTimeFromPace(distanceOf(race), paceSec, race === "10k" || race === "5k" || race === "15k" || race === "20k" ? 1 : 5) : null;
  const base = BASE[race];

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField
            label={t(`${base}.startLabel`)}
            hint={t(`${base}.startHint`)}
            value={start}
            onChange={setStart}
            error={t(`${base}.startError`)}
            valid={startSec !== null}
            placeholder={t("common.placeholderClock")}
          />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-6">
            <ResultHero label={t(`${base}.resultLabel`)} value={formatDuration(result.timeSeconds)} />
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[
                { label: t(`${base}.colDistance`) },
                { label: t(`${base}.colTime`), numeric: true },
                ...(startSec !== null ? [{ label: t(`${base}.colClock`), numeric: true }] : []),
              ]}
              rows={[
                [t(`${base}.half`), formatDuration(result.halfSeconds), ...(startSec !== null ? [clockAfter(startSec, result.halfSeconds)] : [])],
                ...result.splits.map((s, i) => [
                  i === result.splits.length - 1 ? t(`${base}.finish`) : `${s.distanceKm} ${t("calc.common.km")}`,
                  formatDuration(s.elapsedSeconds),
                  ...(startSec !== null ? [clockAfter(startSec, s.elapsedSeconds)] : []),
                ]),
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
