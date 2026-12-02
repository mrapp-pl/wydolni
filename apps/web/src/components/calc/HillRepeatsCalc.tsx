"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { hillRepeats, HILL_REPEATS_RANGE } from "@wydolni/core/hill-repeats";
import { formatPace, formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Liczba z pola w zakresie [min, max]; null = puste lub błędne. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Powtórzenia podbiegów”: nachylenie, długość, powtórzenia, tempa → tempo na podbiegu, przewyższenie, czas. Liczy @wydolni/core. */
export function HillRepeatsCalc() {
  const base = "calc.calculators.hillRepeats";
  const R = HILL_REPEATS_RANGE;
  const [grade, setGrade] = useState("");
  const [length, setLength] = useState("");
  const [reps, setReps] = useState("");
  const [flat, setFlat] = useState("");
  const [jog, setJog] = useState("");

  const g = rangedNumber(grade, R.gradePercent.min, R.gradePercent.max);
  const len = rangedNumber(length, R.repeatM.min, R.repeatM.max);
  const repsN = (() => {
    const n = rangedNumber(reps, R.reps.min, R.reps.max);
    return n !== null && Number.isInteger(n) ? n : null;
  })();
  const flatS = paceValue(flat, "km");
  const jogS = paceValue(jog, "km");
  const r =
    g !== null && len !== null && repsN !== null && flatS !== null && jogS !== null
      ? hillRepeats({ gradePercent: g, repeatMeters: len, reps: repsN, flatPaceSPerKm: flatS, jogPaceSPerKm: jogS })
      : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.gradeLabel`)} hint={t(`${base}.gradeHint`)} value={grade} onChange={setGrade} error={t(`${base}.gradeError`)} valid={g !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.lengthLabel`)} hint={t(`${base}.lengthHint`)} value={length} onChange={setLength} error={t(`${base}.lengthError`)} valid={len !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.repsLabel`)} hint={t(`${base}.repsHint`)} value={reps} onChange={setReps} error={t(`${base}.repsError`)} valid={repsN !== null} inputMode="numeric" />
          <CalcField
            label={t(`${base}.flatPaceLabel`)}
            value={flat}
            onChange={setFlat}
            placeholder={t("calc.common.pacePlaceholder")}
            error={t("calc.common.errors.pace")}
            valid={flatS !== null}
          />
          <CalcField
            label={t(`${base}.jogPaceLabel`)}
            hint={t(`${base}.jogPaceHint`)}
            value={jog}
            onChange={setJog}
            placeholder={t("calc.common.pacePlaceholder")}
            error={t("calc.common.errors.pace")}
            valid={jogS !== null}
          />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(Math.round(r.totalSeconds))} />
            <ResultList
              items={[
                { label: t(`${base}.repPace`), value: formatPace(r.repPaceSPerKm), unit: "/km" },
                { label: t(`${base}.repTime`), value: formatDuration(Math.round(r.repSeconds)) },
                { label: t(`${base}.jogTime`), value: formatDuration(Math.round(r.jogSeconds)) },
                { label: t(`${base}.gainPerRep`), value: String(r.gainPerRepM), unit: t(`${base}.meters`) },
                { label: t(`${base}.totalGain`), value: String(r.totalGainM), unit: t(`${base}.meters`) },
                { label: t(`${base}.climbKm`), value: formatDecimal(r.climbKm, 2), unit: "km" },
              ]}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
