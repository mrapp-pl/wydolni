"use client";

import { useState } from "react";
import { formatDecimal, parseClock, parseDecimal } from "@wydolni/core/calculators";
import { fromDecimalMinutes, parseTimeList, sumTimes, toDecimalMinutes } from "@wydolni/core/time-convert";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultNote } from "./results";

type Mode = "toDecimal" | "fromDecimal" | "sum";
const MODES: readonly Mode[] = ["toDecimal", "fromDecimal", "sum"];
const MODE_KEY = { toDecimal: "modeToDecimal", fromDecimal: "modeFromDecimal", sum: "modeSum" } as const;

/** „Czas na minuty dziesiętne”: mm:ss → minuty dziesiętne, minuty dziesiętne → mm:ss, suma czasów. Liczy @wydolni/core. */
export function TimeConvertCalc() {
  const base = "calc.calculators.timeConvert";
  const [mode, setMode] = useState<Mode>("toDecimal");
  const [time, setTime] = useState("");
  const [decimal, setDecimal] = useState("");
  const [list, setList] = useState("");

  const timeSeconds = parseClock(time);
  const decimalNumber = parseDecimal(decimal);
  const items = parseTimeList(list);

  const toDecimal = timeSeconds !== null ? toDecimalMinutes(timeSeconds) : null;
  const fromDecimal = decimalNumber !== null ? fromDecimalMinutes(decimalNumber) : null;
  const total = items ? sumTimes(items) : null;

  const field =
    mode === "toDecimal" ? (
      <CalcField label={t(`${base}.timeLabel`)} hint={t(`${base}.timeHint`)} value={time} onChange={setTime} error={t(`${base}.timeError`)} valid={toDecimal !== null} />
    ) : mode === "fromDecimal" ? (
      <CalcField label={t(`${base}.decimalLabel`)} hint={t(`${base}.decimalHint`)} value={decimal} onChange={setDecimal} error={t(`${base}.decimalError`)} valid={fromDecimal !== null} inputMode="decimal" />
    ) : (
      <CalcField label={t(`${base}.sumLabel`)} hint={t(`${base}.sumHint`)} value={list} onChange={setList} error={t(`${base}.sumError`)} valid={total !== null} />
    );

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented label={t(`${base}.modeLabel`)} value={mode} onChange={setMode} options={MODES.map((m) => ({ value: m, label: t(`${base}.${MODE_KEY[m]}`) }))} />
          {field}
        </>
      }
      result={
        mode === "toDecimal" && toDecimal !== null ? (
          <ResultHero label={t(`${base}.resultDecimal`)} value={formatDecimal(toDecimal, 2)} unit={t(`${base}.unitMin`)} />
        ) : mode === "fromDecimal" && fromDecimal !== null ? (
          <ResultHero label={t(`${base}.resultTime`)} value={formatDuration(fromDecimal)} />
        ) : mode === "sum" && total !== null && items ? (
          <div className="flex flex-col gap-3">
            <ResultHero label={t(`${base}.resultSum`)} value={formatDuration(total)} />
            <ResultNote>{t(`${base}.countNote`, { count: String(items.length) })}</ResultNote>
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
