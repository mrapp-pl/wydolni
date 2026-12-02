import { useState } from "react";
import { formatDecimal, formatDistance, fromKm, paceInUnit, solvePaceTimeDistance, type DistanceUnit, type SolveFor } from "@wydolni/core/calculators";
import { calcShareUrl } from "@wydolni/core/share-message";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { SITE_URL } from "@/lib/legal";
import {
  Chips,
  clockValue,
  DistancePicker,
  distanceKm,
  PaceInput,
  normalizeClock,
  paceValue,
  ResultEmpty,
  ResultHero,
  ResultRow,
  TimeInput,
  UnitChips,
  type DistanceValue,
} from "./parts";
import { ShareResultButton } from "./ShareResultButton";

export function PaceCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [solveFor, setSolveFor] = useState<SolveFor>("pace");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");
  const [pace, setPace] = useState("");

  const result = solvePaceTimeDistance({
    solveFor,
    distanceKm: solveFor === "distance" ? null : distanceKm(distance, unit),
    timeSeconds: solveFor === "time" ? null : clockValue(time),
    paceSecPerKm: solveFor === "pace" ? null : paceValue(pace, unit),
  });
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");
  const other: DistanceUnit = unit === "km" ? "mi" : "km";

  return (
    <>
      <Card>
        <Chips
          label={t("calc.calculators.pace.solveFor")}
          value={solveFor}
          onChange={setSolveFor}
          options={(["pace", "time", "distance"] as const).map((v) => ({ value: v, label: t(`calc.calculators.pace.solve.${v}`) }))}
        />
        <UnitChips value={unit} onChange={setUnit} />
        {solveFor !== "distance" ? <DistancePicker value={distance} onChange={setDistance} unit={unit} /> : null}
        {solveFor !== "time" ? (
          <TimeInput value={time} onChange={setTime} />
        ) : null}
        {solveFor !== "pace" ? (
          <PaceInput value={pace} onChange={setPace} unit={unit} />
        ) : null}
      </Card>

      <Card accessibilityLiveRegion="polite">
        {result ? (
          <>
            {solveFor === "pace" ? (
              <ResultHero label={t("calc.calculators.pace.solve.pace")} value={formatPace(paceInUnit(result.paceSecPerKm, unit))} unit={paceUnit} />
            ) : solveFor === "time" ? (
              <ResultHero label={t("calc.calculators.pace.solve.time")} value={formatDuration(result.timeSeconds)} />
            ) : (
              <ResultHero
                label={t("calc.calculators.pace.solve.distance")}
                value={formatDistance(fromKm(result.distanceKm, unit))}
                unit={unit === "mi" ? t("calc.common.mi") : t("calc.common.km")}
              />
            )}
            {solveFor !== "pace" ? (
              <ResultRow first cells={[t("calc.common.pace"), `${formatPace(paceInUnit(result.paceSecPerKm, unit))} ${paceUnit}`]} />
            ) : null}
            <ResultRow
              first={solveFor === "pace"}
              cells={[
                t("calc.calculators.pace.otherUnit"),
                `${formatPace(paceInUnit(result.paceSecPerKm, other))} ${other === "mi" ? t("calc.common.perMi") : t("calc.common.perKm")}`,
              ]}
            />
            <ResultRow cells={[t("calc.calculators.pace.speed"), `${formatDecimal(result.speedKmh, 1)} ${t("calc.common.kmh")}`]} />
            <ResultRow cells={[t("calc.calculators.pace.speed"), `${formatDecimal(result.speedMph, 2)} ${t("calc.common.mph")}`]} />
            <ShareResultButton
              url={calcShareUrl(
                "pace",
                {
                  unit,
                  solveFor,
                  distance: distance.choice,
                  distanceCustom: distance.custom,
                  time: normalizeClock(time),
                  pace: normalizeClock(pace),
                },
                SITE_URL,
              )}
              intro={t("calc.mobile.share.pace", {
                distance: formatDistance(fromKm(result.distanceKm, unit)),
                unit: unit === "mi" ? t("calc.common.mi") : t("calc.common.km"),
                time: formatDuration(result.timeSeconds),
                pace: formatPace(paceInUnit(result.paceSecPerKm, unit)),
                paceUnit,
              })}
            />
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.pace.empty")} />
        )}
      </Card>
    </>
  );
}
