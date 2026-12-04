import { useState } from "react";
import { calcShareUrl } from "@wydolni/core/share-message";
import { formatDecimal, formatDistance, fromKm, paceBand, paceInUnit, solvePaceTimeDistance, toKm, type DistanceUnit, type SolveFor } from "@wydolni/core/calculators";
import { paceExample } from "@wydolni/core/calc-examples";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { SITE_URL } from "@/lib/legal";
import {
  AdvancedOptions,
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
  const [step, setStep] = useState<"1" | "5">("5");

  const result = solvePaceTimeDistance({
    solveFor,
    distanceKm: solveFor === "distance" ? null : distanceKm(distance, unit),
    timeSeconds: solveFor === "time" ? null : clockValue(time),
    paceSecPerKm: solveFor === "pace" ? null : paceValue(pace, unit),
  });
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");
  const unitName = unit === "mi" ? "mi" : "km";
  const splits = result ? paceBand({ distanceKm: result.distanceKm, timeSeconds: result.timeSeconds, stepKm: toKm(Number(step), unit) }) : [];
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
        {solveFor !== "distance" ? <DistancePicker value={distance} onChange={setDistance} unit={unit} /> : null}
        {solveFor !== "time" ? (
          <TimeInput value={time} onChange={setTime} />
        ) : null}
        {solveFor !== "pace" ? (
          <PaceInput value={pace} onChange={setPace} unit={unit} />
        ) : null}
        <AdvancedOptions>
          <UnitChips value={unit} onChange={setUnit} />
        </AdvancedOptions>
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
          <ResultEmpty text={t("calc.calculators.pace.empty")} example={{ id: "pace", value: paceExample() }} />
        )}
      </Card>

      {result ? (
        <Card>
          <AppText variant="heading">{t("calc.calculators.pace.splits")}</AppText>
          <Chips
            label={t("calc.calculators.pace.splitsStep")}
            value={step}
            onChange={setStep}
            options={[
              { value: "1", label: t("calc.calculators.pace.splitStep1", { unit: unitName }) },
              { value: "5", label: t("calc.calculators.pace.splitStep5", { unit: unitName }) },
            ]}
          />
          {splits.length > 0 ? (
            <>
              <ResultRow first header cells={[t("calc.common.distance"), t("calc.common.time"), `${t("calc.common.pace")} ${paceUnit}`]} />
              {splits.map((s) => (
                <ResultRow
                  key={s.distanceKm}
                  cells={[`${formatDistance(fromKm(s.distanceKm, unit))} ${unitName}`, formatDuration(s.elapsedSeconds), formatPace(paceInUnit(s.paceSecPerKm, unit))]}
                />
              ))}
            </>
          ) : (
            <AppText variant="caption" tone="muted">
              {t("calc.calculators.pace.splitsTooMany")}
            </AppText>
          )}
        </Card>
      ) : null}
    </>
  );
}
