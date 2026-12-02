import { useState } from "react";
import { Pressable, View } from "react-native";
import { formatPaceRange, paceInUnit, t10kFromAnyResult, type DistanceUnit } from "@wydolni/core/calculators";
import { fitnessIndex, PACE_ZONES, t10kFromResult, thresholdPace, trainingPaces } from "@wydolni/core/paces";
import { formatPace } from "@wydolni/core/time";
import { layout, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";
import {
  CalcInput,
  Chips,
  clockValue,
  DistancePicker,
  distanceKm,
  numberValue,
  ResultEmpty,
  ResultHero,
  ResultRow,
  TimeInput,
  UnitChips,
  type DistanceValue,
} from "./parts";

type Source = "race" | "test30";

export function TrainingPacesCalc() {
  const { c } = useAppTheme();
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [source, setSource] = useState<Source>("race");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");
  const [testKm, setTestKm] = useState("");
  const [beginner, setBeginner] = useState(false);

  const km = distanceKm(distance, unit);
  const seconds = clockValue(time);
  const test = numberValue(testKm, 0, 15);
  const t10k =
    source === "race"
      ? km !== null && seconds !== null
        ? t10kFromAnyResult(km, seconds)
        : null
      : test !== null
        ? t10kFromResult({ kind: "test30", distanceKm: test, beginner })
        : null;
  const paces = t10k !== null ? trainingPaces(t10k) : null;
  const index =
    source === "race" ? (km !== null && seconds !== null ? fitnessIndex(km, seconds) : null) : test !== null ? fitnessIndex(test, 30 * 60) : null;
  const threshold = t10k !== null && index !== null ? thresholdPace({ t10k, fitnessIndex: index }) : null;
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  return (
    <>
      <Card>
        <Chips
          label={t("calc.calculators.trainingPaces.basedOn")}
          value={source}
          onChange={setSource}
          options={(["race", "test30"] as const).map((v) => ({ value: v, label: t(`calc.calculators.trainingPaces.sources.${v}`) }))}
        />
        <UnitChips value={unit} onChange={setUnit} />
        {source === "race" ? (
          <>
            <DistancePicker value={distance} onChange={setDistance} unit={unit} />
            <TimeInput value={time} onChange={setTime} />
          </>
        ) : (
          <>
            <CalcInput
              label={t("calc.calculators.trainingPaces.test30Distance")}
              hint={t("calc.calculators.trainingPaces.test30Hint")}
              value={testKm}
              onChange={setTestKm}
              error={t("calc.common.errors.distance")}
              valid={test !== null}
              keyboard="decimal"
            />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: beginner }}
              onPress={() => setBeginner((v) => !v)}
              style={{ minHeight: layout.touch, flexDirection: "row", alignItems: "center", gap: space.md }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  borderWidth: 2,
                  borderColor: beginner ? c.accent : c.lineStrong,
                  backgroundColor: beginner ? c.accent : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {beginner ? (
                  <AppText variant="label" tone="onAccent" style={{ lineHeight: 18 }}>
                    ✓
                  </AppText>
                ) : null}
              </View>
              <AppText style={{ flex: 1 }}>{t("calc.calculators.trainingPaces.beginner")}</AppText>
            </Pressable>
          </>
        )}
      </Card>

      <Card accessibilityLiveRegion="polite">
        {paces && t10k !== null ? (
          <>
            <ResultHero label={t("calc.calculators.trainingPaces.t10k")} value={formatPace(paceInUnit(t10k, unit))} unit={paceUnit} />
            <ResultRow header first cells={[t("calc.common.zone"), `${t("calc.common.pace")} ${paceUnit}`]} />
            {PACE_ZONES.map((zone) => (
              <ResultRow
                key={zone}
                cells={[
                  <AppText key="z">
                    <AppText variant="number">{zone}</AppText>
                    <AppText tone="muted">{`  ${t(`calc.zones.${zone}.name`)}`}</AppText>
                  </AppText>,
                  formatPaceRange(paces[zone], unit),
                ]}
              />
            ))}
            {threshold ? (
              <>
                <ResultRow cells={[t("calc.calculators.trainingPaces.thresholdFormula"), `${formatPaceRange(threshold.pace, unit)} ${paceUnit}`]} />
                <AppText variant="caption" tone="muted">
                  {t("calc.calculators.trainingPaces.thresholdNote")}
                </AppText>
              </>
            ) : null}
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.trainingPaces.empty")} />
        )}
      </Card>
    </>
  );
}
