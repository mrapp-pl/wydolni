import { useState } from "react";
import { formatDistance } from "@wydolni/core/calculators";
import { gelsExample } from "@wydolni/core/calc-examples";
import { GEL_DEFAULTS, gelPlan } from "@wydolni/core/nutrition";
import { formatDuration } from "@wydolni/core/time";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import {
  AdvancedOptions,
  CalcInput,
  clockValue,
  DistancePicker,
  distanceKm,
  numberValue,
  ResultEmpty,
  ResultHero,
  ResultNote,
  ResultRow,
  TimeInput,
  type DistanceValue,
} from "./parts";

// Wzór: apps/web/src/components/calc/GelsCalc.tsx. Dystans w km (kilometr żelu), jak na web.

export function GelsCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "hm", custom: "" });
  const [time, setTime] = useState("");
  const [perHour, setPerHour] = useState(String(GEL_DEFAULTS.carbsPerHourG));
  const [gelCarbs, setGelCarbs] = useState(String(GEL_DEFAULTS.gelCarbsG));

  const km = distanceKm(distance, "km");
  const seconds = clockValue(time);
  const carbsPerHourG = numberValue(perHour, 0, 200);
  const gelCarbsG = numberValue(gelCarbs, 0, 100);
  const plan =
    km !== null && seconds !== null && carbsPerHourG !== null && gelCarbsG !== null
      ? gelPlan({ distanceKm: km, expectedSeconds: seconds, carbsPerHourG, gelCarbsG })
      : null;

  return (
    <>
      <Card>
        <DistancePicker value={distance} onChange={setDistance} unit="km" />
        <TimeInput label={t("calc.calculators.gels.expected")} value={time} onChange={setTime} />
        <AdvancedOptions>
          <CalcInput
            label={t("calc.calculators.gels.carbsPerHour")}
            hint={t("calc.calculators.gels.carbsHint")}
            value={perHour}
            onChange={setPerHour}
            error={t("calc.common.errors.number")}
            valid={carbsPerHourG !== null}
            keyboard="number"
          />
          <CalcInput
            label={t("calc.calculators.gels.gelCarbs")}
            hint={t("calc.calculators.gels.gelHint")}
            value={gelCarbs}
            onChange={setGelCarbs}
            error={t("calc.common.errors.number")}
            valid={gelCarbsG !== null}
            keyboard="number"
          />
        </AdvancedOptions>
      </Card>

      <Card accessibilityLiveRegion="polite">
        {plan === null ? (
          <ResultEmpty text={t("calc.calculators.gels.empty")} example={{ id: "gels", value: gelsExample() }} />
        ) : plan.gels.length === 0 ? (
          <ResultNote text={t("calc.calculators.gels.noGels")} />
        ) : (
          <>
            <ResultHero label={t("calc.calculators.gels.count")} value={tp("calc.calculators.gels.gelsCount", plan.gels.length)} />
            <ResultRow first cells={[t("calc.calculators.gels.total"), t("calc.calculators.gels.totalValue", { value: plan.totalCarbsG })]} />
            <ResultRow header cells={[t("calc.calculators.gels.number"), t("calc.calculators.gels.minute"), t("calc.calculators.gels.km")]} />
            {plan.gels.map((gel, i) => (
              <ResultRow key={i} cells={[String(i + 1), formatDuration(gel.minute * 60), formatDistance(gel.km, 1)]} />
            ))}
          </>
        )}
      </Card>
    </>
  );
}
