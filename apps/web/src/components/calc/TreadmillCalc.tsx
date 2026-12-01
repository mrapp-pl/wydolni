"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { formatPace } from "@wydolni/core/time";
import { treadmillEquivalent, treadmillEquivalentFromPace, TREADMILL_GRADE_RANGE, TREADMILL_SPEED_RANGE_KMH } from "@wydolni/core/treadmill";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, paceValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultNote } from "./results";

type Mode = "speed" | "pace";

/** Nachylenie 0 jest dozwolone (bieżnia płaska), dlatego osobno od `numberValue` (wymaga > 0). */
export function gradeValue(text: string): number | null {
  if (text.trim() === "") return null;
  const n = numberValue(text.trim() === "0" ? "0,0001" : text, 0, TREADMILL_GRADE_RANGE.max);
  if (n === null) return null;
  return text.trim() === "0" ? 0 : n;
}

/** Przelicznik nachylenia bieżni: prędkość lub tempo + nachylenie → tempo po płaskim. Liczy @wydolni/core. */
export function TreadmillCalc() {
  const [mode, setMode] = useState<Mode>("speed");
  const [speed, setSpeed] = useState("");
  const [pace, setPace] = useState("");
  const [grade, setGrade] = useState("");

  const base = "calc.calculators.treadmill";
  const speedInput = mode === "speed" ? numberValue(speed, TREADMILL_SPEED_RANGE_KMH.min - 1e-9, TREADMILL_SPEED_RANGE_KMH.max) : null;
  const paceInput = mode === "pace" ? paceValue(pace, "km") : null;
  const gradeInput = gradeValue(grade);

  const result =
    gradeInput === null
      ? null
      : mode === "speed"
        ? speedInput !== null
          ? treadmillEquivalent(speedInput, gradeInput)
          : null
        : paceInput !== null
          ? treadmillEquivalentFromPace(paceInput, gradeInput)
          : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t(`${base}.mode`)}
            value={mode}
            onChange={setMode}
            options={[
              { value: "speed", label: t(`${base}.modeSpeed`) },
              { value: "pace", label: t(`${base}.modePace`) },
            ]}
          />
          {mode === "speed" ? (
            <CalcField
              label={t(`${base}.speedLabel`)}
              hint={t(`${base}.speedHint`)}
              value={speed}
              onChange={setSpeed}
              error={t(`${base}.speedError`)}
              valid={speedInput !== null}
              inputMode="decimal"
            />
          ) : (
            <CalcField
              label={t("calc.common.paceKm")}
              value={pace}
              onChange={setPace}
              placeholder={t("calc.common.pacePlaceholder")}
              error={t(`${base}.paceError`)}
              valid={paceInput !== null && treadmillEquivalentFromPace(paceInput, 0) !== null}
            />
          )}
          <CalcField
            label={t(`${base}.gradeLabel`)}
            hint={t(`${base}.gradeHint`)}
            value={grade}
            onChange={setGrade}
            error={t(`${base}.gradeError`)}
            valid={gradeInput !== null}
            inputMode="decimal"
          />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero
              label={t(`${base}.result`)}
              value={result.flatPaceLabel}
              unit={t("calc.common.perKm")}
              note={t(`${base}.resultNote`, {
                grade: formatDecimal(gradeInput ?? 0, 1),
                treadmill: formatPace(result.treadmillPaceSecPerKm),
                flat: result.flatPaceLabel,
                kmh: formatDecimal(result.flatSpeedKmh, 1),
              })}
            />
            {result.gainSecPerKm > 0 ? <ResultNote>{t(`${base}.gainValue`, { sec: result.gainSecPerKm })}</ResultNote> : null}
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
