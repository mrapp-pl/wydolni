"use client";

import { Disclosure } from "@/components/ui/Disclosure";
import { useState } from "react";
import { formatDistance } from "@wydolni/core/calculators";
import { GEL_DEFAULTS, GEL_PRESETS, gelPlan } from "@wydolni/core/nutrition";
import { formatDuration } from "@wydolni/core/time";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, numberValue, TimeField, type DistanceValue } from "./fields";
import { gelsExample } from "@wydolni/core/calc-examples";
import { ResultEmpty, ResultHero, ResultList, ResultNote, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

export function GelsCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "hm", custom: "" });
  const [time, setTime] = useState("");
  const [perHour, setPerHour] = useState(String(GEL_DEFAULTS.carbsPerHourG));
  const [gelCarbs, setGelCarbs] = useState(String(GEL_DEFAULTS.gelCarbsG));

  useLinkState("gels", (s) => {
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
    setPerHour(s.perHour ?? String(GEL_DEFAULTS.carbsPerHourG));
    setGelCarbs(s.gelCarbs ?? String(GEL_DEFAULTS.gelCarbsG));
  });

  const km = distanceKm(distance, "km");
  const seconds = clockValue(time);
  const carbsPerHourG = numberValue(perHour, 0, 200);
  const gelCarbsG = numberValue(gelCarbs, GEL_DEFAULTS.minGelCarbsG - 1, 100);
  const plan =
    km !== null && seconds !== null && seconds <= GEL_DEFAULTS.maxRaceMinutes * 60 && carbsPerHourG !== null && gelCarbsG !== null
      ? gelPlan({ distanceKm: km, expectedSeconds: seconds, carbsPerHourG, gelCarbsG })
      : null;

  return (
    <CalcLayout
      inputs={
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-ink">{t("calc.calculators.gels.presetsTitle")}</p>
            <div className="flex flex-wrap gap-2">
              {GEL_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="min-h-11 rounded-control border border-line bg-surface px-3 text-sm font-medium text-ink"
                  onClick={() => {
                    setDistance({ choice: p.distanceId, custom: "" });
                    setTime(formatDuration(p.seconds));
                  }}
                >
                  {t(`calc.calculators.gels.presets.${p.id}`)}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted">{t("calc.calculators.gels.presetsHint")}</p>
          </div>
          <DistanceField value={distance} onChange={setDistance} />
          <TimeField label={t("calc.calculators.gels.expected")} value={time} onChange={setTime} />
          <Disclosure summary={t("calc.common.advanced")}>
            <div className="flex flex-col gap-4">
              <CalcField
                label={t("calc.calculators.gels.carbsPerHour")}
                hint={t("calc.calculators.gels.carbsHint")}
                value={perHour}
                onChange={setPerHour}
                error={t("calc.common.errors.number")}
                valid={carbsPerHourG !== null}
                inputMode="numeric"
              />
              <CalcField
                label={t("calc.calculators.gels.gelCarbs")}
                hint={t("calc.calculators.gels.gelHint")}
                value={gelCarbs}
                onChange={setGelCarbs}
                error={t("calc.common.errors.number")}
                valid={gelCarbsG !== null}
                inputMode="numeric"
              />
            </div>
          </Disclosure>
        </>
      }
      result={
        plan === null ? (
          <ResultEmpty text={t("calc.calculators.gels.empty")} example={{ id: "gels", value: gelsExample() }} />
        ) : plan.gels.length === 0 ? (
          <ResultNote>{t("calc.calculators.gels.noGels")}</ResultNote>
        ) : (
          <>
            <ResultHero label={t("calc.calculators.gels.count")} value={tp("calc.calculators.gels.gelsCount", plan.gels.length)} />
            <ResultList
              items={[{ label: t("calc.calculators.gels.total"), value: t("calc.calculators.gels.totalValue", { value: plan.totalCarbsG }) }]}
            />
            <ResultTable
              label={t("calc.calculators.gels.name")}
              columns={[
                { label: t("calc.calculators.gels.number"), numeric: true },
                { label: t("calc.calculators.gels.minute"), numeric: true },
                { label: t("calc.calculators.gels.km"), numeric: true },
              ]}
              rows={plan.gels.map((gel, i) => [String(i + 1), formatDuration(gel.minute * 60), formatDistance(gel.km, 1)])}
            />
            <ShareResult id="gels" state={{ distance: distance.choice, distanceCustom: distance.custom, time, perHour, gelCarbs }} />
          </>
        )
      }
    />
  );
}
