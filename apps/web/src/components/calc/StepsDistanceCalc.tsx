"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { kmToSteps, stepsToKm, STEPS_RANGE } from "@wydolni/core/steps-distance";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

type Mode = "steps" | "km";

/** „Kroki na kilometry”: liczba kroków (albo dystans) + długość kroku → dystans (albo liczba kroków). Liczy @wydolni/core. */
export function StepsDistanceCalc() {
  const base = "calc.calculators.stepsDistance";
  const [mode, setMode] = useState<Mode>("steps");
  const [amount, setAmount] = useState("");
  const [stepCm, setStepCm] = useState("");

  const stepM = numberValue(stepCm, STEPS_RANGE.stepM.min * 100 - 1e-9, STEPS_RANGE.stepM.max * 100);
  const stepMeters = stepM !== null ? stepM / 100 : null;
  const range = mode === "steps" ? STEPS_RANGE.steps : STEPS_RANGE.km;
  const value = numberValue(amount, range.min - 1e-9, range.max);

  const km = mode === "steps" && value !== null && stepMeters !== null ? stepsToKm(value, stepMeters) : null;
  const steps = mode === "km" && value !== null && stepMeters !== null ? kmToSteps(value, stepMeters) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t(`${base}.mode`)}
            value={mode}
            onChange={(m: Mode) => {
              setMode(m);
              setAmount("");
            }}
            options={[
              { value: "steps", label: t(`${base}.modeSteps`) },
              { value: "km", label: t(`${base}.modeKm`) },
            ]}
          />
          <CalcField
            label={t(mode === "steps" ? `${base}.stepsLabel` : `${base}.kmLabel`)}
            value={amount}
            onChange={setAmount}
            error={t(mode === "steps" ? `${base}.stepsError` : `${base}.kmError`)}
            valid={value !== null}
            inputMode="decimal"
          />
          <CalcField label={t(`${base}.stepLabel`)} hint={t(`${base}.stepHint`)} value={stepCm} onChange={setStepCm} error={t(`${base}.stepError`)} valid={stepM !== null} inputMode="decimal" />
        </>
      }
      result={
        km !== null ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.resultKm`)} value={formatDecimal(km, 2)} unit={t("calc.common.km")} />
            <ResultList items={[{ label: t(`${base}.resultMiles`), value: formatDecimal(km / 1.609344, 2), unit: t(`${base}.unitMiles`) }]} />
          </div>
        ) : steps !== null ? (
          <ResultHero label={t(`${base}.resultSteps`)} value={steps.toLocaleString("pl-PL")} unit={t(`${base}.unitSteps`)} />
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
