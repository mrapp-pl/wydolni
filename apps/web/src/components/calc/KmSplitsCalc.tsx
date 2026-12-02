"use client";

import { useId, useState } from "react";
import { analyzeKmSplits, parseKmSplits } from "@wydolni/core/km-splits";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Signed seconds per km for display, e.g. "+4 s", "−3 s", "0 s". */
function signedSeconds(value: number): string {
  if (value === 0) return "0 s";
  return `${value > 0 ? "+" : "−"}${Math.abs(value)} s`;
}

/** „Analiza kilometrów”: wklejone tempa kilometrów → średnie, najszybszy i najwolniejszy km, rozrzut, połowy. Liczy @wydolni/core. */
export function KmSplitsCalc() {
  const base = "calc.calculators.kmSplits";
  const listId = useId();
  const hintId = useId();
  const [text, setText] = useState("");
  // Błąd dopiero po opuszczeniu pola, żeby czytnik nie przerywał w trakcie wklejania/pisania.
  const [touched, setTouched] = useState(false);

  const paces = parseKmSplits(text);
  const result = paces ? analyzeKmSplits(paces) : null;
  const invalid = touched && text.trim() !== "" && result === null;
  const errorId = `${listId}-error`;

  return (
    <CalcLayout
      inputs={
        <div className="flex flex-col gap-1">
          <label htmlFor={listId} className="text-sm font-medium text-ink">
            {t(`${base}.listLabel`)}
          </label>
          <textarea
            id={listId}
            aria-describedby={invalid ? `${hintId} ${errorId}` : hintId}
            aria-invalid={invalid}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onBlur={() => setTouched(true)}
            rows={8}
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            placeholder={t(`${base}.listPlaceholder`)}
            className="font-numeric min-h-40 w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-md text-ink placeholder:text-muted focus-visible:border-accent focus-visible:outline-offset-0"
          />
          <p id={hintId} className="text-sm text-muted">
            {t(`${base}.listHint`)}
          </p>
          {invalid ? (
            <p id={errorId} role="alert" className="text-sm text-bad">
              {t(`${base}.listError`)}
            </p>
          ) : null}
        </div>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.averagePaceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.total`), value: formatDuration(Math.round(paces!.reduce((sum, p) => sum + p, 0))) },
                { label: t(`${base}.fastest`), value: formatPace(result.fastest.paceSPerKm), unit: t(`${base}.atKm`, { km: String(result.fastest.km) }) },
                { label: t(`${base}.slowest`), value: formatPace(result.slowest.paceSPerKm), unit: t(`${base}.atKm`, { km: String(result.slowest.km) }) },
                { label: t(`${base}.spread`), value: `${result.spreadSPerKm} s` },
                { label: t(`${base}.firstHalf`), value: formatPace(result.firstHalfSPerKm), unit: "/km" },
                { label: t(`${base}.secondHalf`), value: formatPace(result.secondHalfSPerKm), unit: "/km" },
                { label: t(`${base}.halfDiff`), value: signedSeconds(result.halfDiffSPerKm) },
                { label: t(`${base}.stdDev`), value: `${String(result.stdDevSPerKm).replace(".", ",")} s` },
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
