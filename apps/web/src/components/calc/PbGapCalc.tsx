"use client";

import { useState } from "react";
import { formatDecimal, paceInUnit, pbGap, type DistanceUnit } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, DistanceField, distanceKm, TimeField, UnitSwitch, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";
import { ShareResult, useLinkState } from "./share";

export function PbGapCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [current, setCurrent] = useState("");
  const [target, setTarget] = useState("");

  useLinkState("pbGap", (s) => {
    setUnit(s.unit as DistanceUnit);
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setCurrent(s.current ?? "");
    setTarget(s.target ?? "");
  });

  const km = distanceKm(distance, unit);
  const currentSeconds = clockValue(current);
  const targetSeconds = clockValue(target);
  const gap = km !== null && currentSeconds !== null && targetSeconds !== null ? pbGap({ distanceKm: km, currentSeconds, targetSeconds }) : null;
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  return (
    <CalcLayout
      inputs={
        <>
          <UnitSwitch value={unit} onChange={setUnit} />
          <DistanceField value={distance} onChange={setDistance} unit={unit} />
          <TimeField label={t("calc.calculators.pbGap.current")} value={current} onChange={setCurrent} />
          <TimeField label={t("calc.calculators.pbGap.target")} value={target} onChange={setTarget} />
        </>
      }
      result={
        gap === null ? (
          <ResultEmpty text={t("calc.calculators.pbGap.empty")} />
        ) : gap.diffSeconds <= 0 ? (
          <ResultNote>{t("calc.calculators.pbGap.notFaster")}</ResultNote>
        ) : (
          <>
            <ResultHero label={t("calc.calculators.pbGap.diff")} value={formatDuration(gap.diffSeconds)} />
            <ShareResult id="pbGap" state={{ unit, distance: distance.choice, distanceCustom: distance.custom, current, target }} />
            <ResultList
              items={[
                {
                  label: unit === "mi" ? t("calc.calculators.pbGap.perMi") : t("calc.calculators.pbGap.perKm"),
                  value: t("calc.calculators.pbGap.perKmValue", { value: formatDecimal(paceInUnit(gap.perKmSeconds, unit), 1) }),
                },
                { label: t("calc.calculators.pbGap.percent"), value: `${formatDecimal(gap.percent, 1)}%` },
                { label: t("calc.calculators.pbGap.paceNow"), value: formatPace(paceInUnit(gap.currentPaceSecPerKm, unit)), unit: paceUnit },
                { label: t("calc.calculators.pbGap.paceTarget"), value: formatPace(paceInUnit(gap.targetPaceSecPerKm, unit)), unit: paceUnit },
                {
                  label: t("calc.calculators.pbGap.index"),
                  value: `${formatDecimal(gap.currentIndex, 1)} → ${formatDecimal(gap.targetIndex, 1)}`,
                },
              ]}
            />
          </>
        )
      }
    />
  );
}
