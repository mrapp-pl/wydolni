"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { formatPace } from "@wydolni/core/time";
import { flatEquivalentPace, SLOPE_GRADE_RANGE, SLOPE_WALK_GRADE, slopePace, slopePaceTable } from "@wydolni/core/treadmill";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, paceValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";

/** Nachylenie w % ze znakiem („-5”, „−5”, „8,5”); 0 jest poprawne. */
export function signedGradeValue(text: string): number | null {
  const s = text.trim().replace("−", "-");
  if (s === "") return null;
  const negative = s.startsWith("-");
  const n = parseDecimal(negative ? s.slice(1) : s);
  if (n === null) return null;
  const value = negative ? -n : n;
  return value >= SLOPE_GRADE_RANGE.min && value <= SLOPE_GRADE_RANGE.max ? (value === 0 ? 0 : value) : null;
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

/** Tempo na podbiegu/zbiegu przy takim samym wysiłku jak po płaskim (Minetti). Liczy @wydolni/core. */
type Mode = "toSlope" | "toFlat";

export function SlopePaceCalc() {
  const [mode, setMode] = useState<Mode>("toSlope");
  const [pace, setPace] = useState("");
  const [grade, setGrade] = useState("");
  const base = "calc.calculators.slopePace";

  const flat = paceValue(pace, "km");
  const gradeInput = signedGradeValue(grade);
  const result = flat !== null && gradeInput !== null ? slopePace(flat, gradeInput) : null;
  const table = flat !== null && slopePace(flat, 0) ? slopePaceTable(flat) : [];
  const reverse = flat !== null && gradeInput !== null ? flatEquivalentPace(flat, gradeInput) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t(`${base}.modeLabel`)}
            value={mode}
            onChange={setMode}
            options={[
              { value: "toSlope", label: t(`${base}.modeToSlope`) },
              { value: "toFlat", label: t(`${base}.modeToFlat`) },
            ]}
          />
          <CalcField
            label={mode === "toFlat" ? t(`${base}.slopePaceLabel`) : t("calc.common.paceKm")}
            value={pace}
            onChange={setPace}
            placeholder={t("calc.common.pacePlaceholder")}
            error={t(mode === "toFlat" ? `${base}.slopePaceError` : `${base}.paceError`)}
            valid={flat !== null && (mode === "toFlat" ? flatEquivalentPace(flat, 0) !== null : slopePace(flat, 0) !== null)}
          />
          <CalcField
            label={t(`${base}.gradeLabel`)}
            hint={t(`${base}.gradeHint`)}
            value={grade}
            onChange={setGrade}
            error={t(`${base}.gradeError`)}
            valid={gradeInput !== null}
            inputMode="text"
          />
        </>
      }
      result={
        mode === "toFlat" ? (
          reverse ? (
            <ResultHero
              label={t(`${base}.resultFlat`)}
              value={reverse.flatLabel}
              unit={t("calc.common.perKm")}
              note={t(`${base}.resultFlatNote`, {
                grade: formatDecimal(reverse.gradePercent, 1),
                slope: formatPace(reverse.slopePaceSecPerKm),
                flat: reverse.flatLabel,
              })}
            />
          ) : (
            <ResultEmpty text={t(`${base}.emptyFlat`)} />
          )
        ) : result && flat !== null ? (
          <div className="flex flex-col gap-4">
            <ResultHero
              label={t(`${base}.result`)}
              value={result.paceLabel}
              unit={t("calc.common.perKm")}
              note={t(`${base}.resultNote`, {
                grade: formatDecimal(result.gradePercent, 1),
                flat: slopePace(flat, 0)!.paceLabel,
                slope: result.paceLabel,
              })}
            />
            {result.gradePercent > SLOPE_WALK_GRADE ? <ResultNote>{t(`${base}.walkNote`)}</ResultNote> : null}
            <ResultTable
              caption={t(`${base}.tableTitle`)}
              columns={[
                { label: t(`${base}.colGrade`) },
                { label: t(`${base}.colPace`), numeric: true },
                { label: t(`${base}.colDelta`), numeric: true },
              ]}
              rows={table.map((r) => [`${signed(r.gradePercent)}%`, r.paceLabel, `${r.deltaSecPerKm > 0 ? "+" : r.deltaSecPerKm < 0 ? "−" : ""}${Math.abs(r.deltaSecPerKm)} s`])}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
