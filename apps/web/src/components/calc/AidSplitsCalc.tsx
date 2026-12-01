"use client";

import { useState } from "react";
import { effortSplits, formatDecimal, type AidPoint } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, numberValue, TimeField } from "./fields";
import { gainMeters } from "./KmEffortCalc";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";

const ROWS = 6;
type Row = { km: string; gain: string };
const base = "calc.calculators.aidSplits";

/** Międzyczasy na punktach trasy górskiej: czas docelowy dzielony wg km-effort odcinków. Liczy @wydolni/core. */
export function AidSplitsCalc() {
  const [target, setTarget] = useState("");
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: ROWS }, () => ({ km: "", gain: "" })));
  const update = (i: number, patch: Partial<Row>) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const targetS = clockValue(target);
  const started = rows.filter((r) => r.km.trim() !== "" || r.gain.trim() !== "");
  const parsed = started.map((r) => ({ km: numberValue(r.km), gainM: gainMeters(r.gain) }));
  const complete = parsed.every((p): p is AidPoint => p.km !== null && p.gainM !== null);
  const splits = targetS !== null && started.length > 0 && complete ? effortSplits(parsed as AidPoint[], targetS) : null;
  const first = splits?.[0];

  return (
    <CalcLayout
      inputs={
        <>
          <TimeField label={t(`${base}.targetLabel`)} hint={t(`${base}.targetHint`)} value={target} onChange={setTarget} />
          {rows.map((row, i) => (
            <fieldset key={i} className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium text-ink">{t(`${base}.pointLabel`, { n: i + 1 })}</legend>
              <CalcField
                label={t(`${base}.kmLabel`)}
                hint={i === 0 ? t(`${base}.kmHint`) : undefined}
                value={row.km}
                onChange={(v) => update(i, { km: v })}
                error={t(`${base}.kmError`)}
                valid={numberValue(row.km) !== null}
                inputMode="decimal"
              />
              <CalcField
                label={t(`${base}.gainLabel`)}
                value={row.gain}
                onChange={(v) => update(i, { gain: v })}
                error={t(`${base}.gainError`)}
                valid={gainMeters(row.gain) !== null}
                inputMode="numeric"
              />
            </fieldset>
          ))}
        </>
      }
      result={
        splits && first ? (
          <div className="flex flex-col gap-4">
            <ResultHero
              label={t(`${base}.result`)}
              value={formatDuration(Math.round(first.cumulativeSeconds))}
              note={t(`${base}.resultNote`)}
            />
            <ResultTable
              label={t(`${base}.tableLabel`)}
              columns={[
                { label: t(`${base}.colKm`), numeric: true },
                { label: t(`${base}.colSection`) },
                { label: t(`${base}.colPace`), numeric: true },
                { label: t(`${base}.colTime`), numeric: true },
              ]}
              rows={splits.map((r) => [
                formatDecimal(r.km, 1),
                t(`${base}.sectionValue`, { km: formatDecimal(r.sectionKm, 1), gain: formatDecimal(r.sectionGainM, 0) }),
                formatPace(Math.round(r.paceSecPerKm)),
                formatDuration(Math.round(r.cumulativeSeconds)),
              ])}
            />
          </div>
        ) : started.length > 0 && targetS !== null ? (
          <ResultNote>{t(`${base}.incomplete`)}</ResultNote>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
