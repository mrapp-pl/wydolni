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
import { predictExample } from "@wydolni/core/calc-examples";
import { fitnessIndex } from "@wydolni/core/paces";
import { calcShareUrl } from "@wydolni/core/share-message";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { SITE_URL } from "@/lib/legal";
import { AdvancedOptions, clockValue, DistancePicker, distanceKm, normalizeClock, ResultEmpty, ResultHero, ResultRow, TimeInput, UnitChips, type DistanceValue } from "./parts";
import { ShareResultButton } from "./ShareResultButton";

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
        <DistancePicker label={t("calc.calculators.predict.fromResult")} value={distance} onChange={setDistance} unit={unit} />
        <TimeInput value={time} onChange={setTime} />
        <AdvancedOptions>
          <UnitChips value={unit} onChange={setUnit} />
        </AdvancedOptions>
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
            <ShareResultButton
              url={calcShareUrl(
                "predict",
                { unit, distance: distance.choice, distanceCustom: distance.custom, time: normalizeClock(time) },
                SITE_URL,
              )}
              intro={t("calc.mobile.share.predict", {
                distance:
                  distance.choice === "custom"
                    ? `${distance.custom.trim()} ${unit === "mi" ? t("calc.common.mi") : t("calc.common.km")}`
                    : t(`calc.distances.${distance.choice}`),
                time: formatDuration(seconds ?? 0),
              })}
            />
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.predict.empty")} example={{ id: "predict", value: predictExample() }} />
        )}
      </Card>
    </>
  );
}
