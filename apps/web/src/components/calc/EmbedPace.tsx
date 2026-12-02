"use client";

import { useState } from "react";
import { formatDecimal, RACE_DISTANCES, solvePaceTimeDistance, type RaceDistanceId } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { clockValue, paceValue, PaceField, SelectField, Segmented, TimeField } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

const EMBED_DISTANCES: RaceDistanceId[] = ["5k", "10k", "hm", "marathon"];

/** Kalkulator tempo ↔ czas do osadzenia: ta sama logika co `/kalkulatory/tempo-czas-dystans`, bez zapisów i udostępniania. */
export function EmbedPace({ initialDistance = "10k" }: { initialDistance?: RaceDistanceId }) {
  const [solveFor, setSolveFor] = useState<"pace" | "time">("pace");
  const [distance, setDistance] = useState<RaceDistanceId>(initialDistance);
  const [time, setTime] = useState("");
  const [pace, setPace] = useState("");

  const km = RACE_DISTANCES.find((d) => d.id === distance)!.km;
  const result = solvePaceTimeDistance({
    solveFor,
    distanceKm: km,
    timeSeconds: solveFor === "time" ? null : clockValue(time),
    paceSecPerKm: solveFor === "pace" ? null : paceValue(pace, "km"),
  });

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={t("calc.calculators.pace.solveFor")}
        value={solveFor}
        onChange={setSolveFor}
        options={(["pace", "time"] as const).map((v) => ({ value: v, label: t(`calc.calculators.pace.solve.${v}`) }))}
      />
      <SelectField
        label={t("embed.distance")}
        value={distance}
        onChange={setDistance}
        options={EMBED_DISTANCES.map((id) => ({ value: id, label: t(`calc.distances.${id}`) }))}
      />
      {solveFor === "pace" ? <TimeField value={time} onChange={setTime} /> : <PaceField value={pace} onChange={setPace} unit="km" />}
      <div aria-live="polite" className="flex flex-col gap-3">
        {result ? (
          <>
            <ResultHero
              label={t(`calc.calculators.pace.solve.${solveFor}`)}
              value={solveFor === "pace" ? formatPace(result.paceSecPerKm) : formatDuration(result.timeSeconds)}
              unit={solveFor === "pace" ? t("calc.common.perKm") : undefined}
            />
            <ResultList
              items={[
                { label: t("calc.calculators.pace.speed"), value: formatDecimal(result.speedKmh, 1), unit: t("calc.common.kmh") },
              ]}
            />
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.pace.empty")} />
        )}
      </div>
    </div>
  );
}
