import { useState } from "react";
import {
  formatDecimal,
  formatPaceRange,
  formatTimeRange,
  PREDICTION_RANGE_KM,
  PREDICTION_TARGETS,
  predictionTable,
  RACE_DISTANCES,
  raceDistanceKm,
  type DistanceUnit,
} from "@wydolni/core/calculators";
import { fitnessIndex } from "@wydolni/core/paces";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { clockValue, DistancePicker, distanceKm, ResultEmpty, ResultHero, ResultRow, TimeInput, UnitChips, type DistanceValue } from "./parts";

const nameOf = (km: number) => {
  const d = RACE_DISTANCES.find((r) => Math.abs(r.km - km) < 1e-6);
  return d ? t(`calc.distances.${d.id}`) : "";
};

export function PredictCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");

  const fromKm = distanceKm(distance, unit);
  const seconds = clockValue(time);
  const index = fromKm !== null && seconds !== null ? fitnessIndex(fromKm, seconds) : null;
  const rows = fromKm !== null && seconds !== null ? predictionTable(seconds, fromKm, PREDICTION_TARGETS.map(raceDistanceKm)) : [];
  const outOfRange = fromKm !== null && (fromKm < PREDICTION_RANGE_KM.min - 1e-9 || fromKm > PREDICTION_RANGE_KM.max + 1e-9);
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  return (
    <>
      <Card>
        <UnitChips value={unit} onChange={setUnit} />
        <DistancePicker label={t("calc.calculators.predict.fromResult")} value={distance} onChange={setDistance} unit={unit} />
        <TimeInput value={time} onChange={setTime} />
      </Card>

      <Card accessibilityLiveRegion="polite">
        {index !== null && rows.length > 0 ? (
          <>
            <ResultHero label={t("calc.calculators.predict.index")} value={formatDecimal(index, 1)} note={t("calc.calculators.predict.indexHint")} />
            {outOfRange ? (
              <AppText variant="caption" tone="warn">
                {t("calc.calculators.predict.outOfRange")}
              </AppText>
            ) : null}
            <ResultRow header first cells={[t("calc.common.distance"), t("calc.calculators.predict.range"), `${t("calc.common.pace")} ${paceUnit}`]} />
            {rows.map(({ distanceKm: km, prediction: p }) => (
              <ResultRow
                key={km}
                cells={[nameOf(km), formatTimeRange(p.range.fast, p.range.slow), formatPaceRange({ fast: p.range.fast / km, slow: p.range.slow / km }, unit)]}
              />
            ))}
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.predict.empty")} />
        )}
      </Card>
    </>
  );
}
