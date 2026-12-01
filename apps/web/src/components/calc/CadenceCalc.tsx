"use client";

import { useState } from "react";
import { CADENCE_RANGE, cadenceFromStep, cadenceTable, formatDecimal, stepLengthM, stepsOnDistances, stepsPerKm } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, PaceField, paceValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultTable } from "./results";

type Mode = "step" | "cadence";

export function CadenceCalc() {
  const [mode, setMode] = useState<Mode>("step");
  const [pace, setPace] = useState("");
  const [cadence, setCadence] = useState("");
  const [step, setStep] = useState("");

  const paceSec = paceValue(pace, "km");
  const cadenceValue = numberValue(cadence, CADENCE_RANGE.spm.min - 1e-9, CADENCE_RANGE.spm.max);
  const stepValue = numberValue(step, CADENCE_RANGE.stepM.min - 1e-9, CADENCE_RANGE.stepM.max);

  const stepM = mode === "step" && paceSec !== null && cadenceValue !== null ? stepLengthM(paceSec, cadenceValue) : null;
  const spm = mode === "cadence" && paceSec !== null && stepValue !== null ? cadenceFromStep(paceSec, stepValue) : null;
  const usedStep = mode === "step" ? stepM : stepValue;
  const perKm = usedStep !== null ? stepsPerKm(usedStep) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.cadence.mode")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "step", label: t("calc.calculators.cadence.modeStep") },
              { value: "cadence", label: t("calc.calculators.cadence.modeCadence") },
            ]}
          />
          <PaceField value={pace} onChange={setPace} unit="km" />
          {mode === "step" ? (
            <CalcField
              label={t("calc.calculators.cadence.cadenceLabel")}
              hint={t("calc.calculators.cadence.cadenceHint")}
              value={cadence}
              onChange={setCadence}
              error={t("calc.calculators.cadence.cadenceError")}
              valid={cadenceValue !== null}
              inputMode="decimal"
            />
          ) : (
            <CalcField
              label={t("calc.calculators.cadence.stepLabel")}
              hint={t("calc.calculators.cadence.stepHint")}
              value={step}
              onChange={setStep}
              error={t("calc.calculators.cadence.stepError")}
              valid={stepValue !== null}
              inputMode="decimal"
            />
          )}
        </>
      }
      result={
        <div className="flex flex-col gap-6">
          {stepM !== null ? (
            <ResultHero label={t("calc.calculators.cadence.resultStep")} value={formatDecimal(stepM, 2)} unit="m" />
          ) : spm !== null ? (
            <ResultHero label={t("calc.calculators.cadence.resultCadence")} value={String(Math.round(spm))} unit={t("calc.calculators.cadence.unitSpm")} />
          ) : (
            <ResultEmpty text={t("calc.calculators.cadence.empty")} />
          )}
          {perKm !== null && (
            <ResultList items={[{ label: t("calc.calculators.cadence.stepsPerKm"), value: String(Math.round(perKm)) }]} />
          )}
          {usedStep !== null && (
            <ResultTable
              caption={t("calc.calculators.cadence.stepsTableCaption")}
              columns={[{ label: t("calc.calculators.cadence.colDistance") }, { label: t("calc.calculators.cadence.colSteps"), numeric: true }]}
              rows={stepsOnDistances(usedStep).map((r) => [
                t(`calc.calculators.cadence.distance.${r.id}`),
                Math.round(r.steps).toLocaleString("pl-PL"),
              ])}
            />
          )}
          {paceSec !== null && (
            <ResultTable
              caption={t("calc.calculators.cadence.tableCaption")}
              columns={[{ label: t("calc.calculators.cadence.colCadence"), numeric: true }, { label: t("calc.calculators.cadence.colStep"), numeric: true }]}
              rows={cadenceTable(paceSec).map((r) => [String(r.cadenceSpm), formatDecimal(r.stepM, 2)])}
            />
          )}
        </div>
      }
    />
  );
}
