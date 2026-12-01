import { useState } from "react";
import { View } from "react-native";
import { courseAdjustedTime, parseDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import {
  CalcInput,
  clockValue,
  DistancePicker,
  distanceKm,
  FieldPair,
  formatSignedDuration,
  ResultEmpty,
  ResultHero,
  ResultRow,
  TimeInput,
  type DistanceValue,
} from "./parts";

// Wzór: apps/web/src/components/calc/CourseCalc.tsx. Dystans w km (tempo wyniku też /km), jak na web.

/** Metry przewyższenia: 0 lub więcej (pusty tekst = brak wartości). */
const meters = (text: string) => {
  const n = parseDecimal(text);
  return n !== null && n <= 10000 ? n : null;
};

export function CourseCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");
  const [gain, setGain] = useState("");
  const [loss, setLoss] = useState("");

  const km = distanceKm(distance, "km");
  const flat = clockValue(time);
  const gainM = meters(gain);
  const lossM = loss.trim() === "" ? undefined : meters(loss);
  const result =
    km !== null && flat !== null && gainM !== null && lossM !== null
      ? courseAdjustedTime({ distanceKm: km, flatTimeSeconds: flat, elevationGainM: gainM, elevationLossM: lossM })
      : null;

  return (
    <>
      <Card>
        <DistancePicker value={distance} onChange={setDistance} unit="km" />
        <TimeInput
          label={t("calc.calculators.course.flatTime")}
          hint={`${t("calc.calculators.course.flatTimeHint")} ${t("calc.mobile.timeHint")}`}
          value={time}
          onChange={setTime}
        />
        <View style={{ gap: space.xs }}>
          <FieldPair>
            <CalcInput
              label={t("calc.calculators.course.gain")}
              value={gain}
              onChange={setGain}
              error={t("calc.common.errors.meters")}
              valid={gainM !== null}
              keyboard="number"
            />
            <CalcInput
              label={t("calc.calculators.course.loss")}
              value={loss}
              onChange={setLoss}
              error={t("calc.common.errors.meters")}
              valid={lossM !== null}
              keyboard="number"
            />
          </FieldPair>
          <AppText variant="caption" tone="muted">
            {t("calc.calculators.course.lossHint")}
          </AppText>
        </View>
      </Card>

      <Card accessibilityLiveRegion="polite">
        {result ? (
          <>
            <ResultHero label={t("calc.calculators.course.time")} value={formatDuration(result.timeSeconds)} />
            <ResultRow first cells={[t("calc.calculators.course.correction"), formatSignedDuration(result.correctionSeconds)]} />
            <ResultRow cells={[t("calc.calculators.course.pace"), `${formatPace(result.paceSecPerKm)} ${t("calc.common.perKm")}`]} />
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.course.empty")} />
        )}
      </Card>
    </>
  );
}
