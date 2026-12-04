import { useState } from "react";
import { formatDecimal, paceInUnit, pbGap, type DistanceUnit } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { AdvancedOptions, clockValue, DistancePicker, distanceKm, ResultEmpty, ResultHero, ResultNote, ResultRow, TimeInput, UnitChips, type DistanceValue } from "./parts";

// Wzór: apps/web/src/components/calc/PbGapCalc.tsx.

export function PbGapCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [current, setCurrent] = useState("");
  const [target, setTarget] = useState("");

  const km = distanceKm(distance, unit);
  const currentSeconds = clockValue(current);
  const targetSeconds = clockValue(target);
  const gap = km !== null && currentSeconds !== null && targetSeconds !== null ? pbGap({ distanceKm: km, currentSeconds, targetSeconds }) : null;
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  return (
    <>
      <Card>
        <DistancePicker value={distance} onChange={setDistance} unit={unit} />
        <TimeInput label={t("calc.calculators.pbGap.current")} value={current} onChange={setCurrent} />
        <TimeInput label={t("calc.calculators.pbGap.target")} value={target} onChange={setTarget} />
        <AdvancedOptions>
          <UnitChips value={unit} onChange={setUnit} />
        </AdvancedOptions>
      </Card>

      <Card accessibilityLiveRegion="polite">
        {gap === null ? (
          <ResultEmpty text={t("calc.calculators.pbGap.empty")} />
        ) : gap.diffSeconds <= 0 ? (
          <ResultNote text={t("calc.calculators.pbGap.notFaster")} />
        ) : (
          <>
            <ResultHero label={t("calc.calculators.pbGap.diff")} value={formatDuration(gap.diffSeconds)} />
            <ResultRow
              first
              cells={[
                unit === "mi" ? t("calc.calculators.pbGap.perMi") : t("calc.calculators.pbGap.perKm"),
                t("calc.calculators.pbGap.perKmValue", { value: formatDecimal(paceInUnit(gap.perKmSeconds, unit), 1) }),
              ]}
            />
            <ResultRow cells={[t("calc.calculators.pbGap.percent"), `${formatDecimal(gap.percent, 1)}%`]} />
            <ResultRow cells={[t("calc.calculators.pbGap.paceNow"), `${formatPace(paceInUnit(gap.currentPaceSecPerKm, unit))} ${paceUnit}`]} />
            <ResultRow cells={[t("calc.calculators.pbGap.paceTarget"), `${formatPace(paceInUnit(gap.targetPaceSecPerKm, unit))} ${paceUnit}`]} />
            <ResultRow cells={[t("calc.calculators.pbGap.index"), `${formatDecimal(gap.currentIndex, 1)} → ${formatDecimal(gap.targetIndex, 1)}`]} />
          </>
        )}
      </Card>
    </>
  );
}
