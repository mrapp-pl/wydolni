"use client";

import { useState } from "react";
import { combineSegments, formatDecimal, formatDistance, type SegmentInput } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, numberValue, TimeField } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";

const ROWS = 4;
type Row = { distance: string; time: string };

export function SegmentsCalc() {
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: ROWS }, () => ({ distance: "", time: "" })));
  const update = (i: number, patch: Partial<Row>) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const started = rows.filter((r) => r.distance.trim() !== "" || r.time.trim() !== "");
  const parsed = started.map((r) => ({ distanceKm: numberValue(r.distance), timeSeconds: clockValue(r.time) }));
  const complete = parsed.every((p): p is SegmentInput => p.distanceKm !== null && p.timeSeconds !== null);
  const result = started.length > 0 && complete ? combineSegments(parsed as SegmentInput[]) : null;

  return (
    <CalcLayout
      inputs={
        <>
          {rows.map((row, i) => (
            <fieldset key={i} className="flex flex-col gap-3">
              <legend className="mb-1 text-sm font-medium text-ink">{t("calc.calculators.segments.segmentLabel", { n: i + 1 })}</legend>
              <CalcField
                label={t("calc.calculators.segments.distanceLabel")}
                hint={i === 0 ? t("calc.calculators.segments.distanceHint") : undefined}
                value={row.distance}
                onChange={(v) => update(i, { distance: v })}
                error={t("calc.calculators.segments.distanceError")}
                valid={numberValue(row.distance) !== null}
                inputMode="decimal"
              />
              <TimeField label={t("calc.calculators.segments.timeLabel")} value={row.time} onChange={(v) => update(i, { time: v })} />
            </fieldset>
          ))}
        </>
      }
      result={
        <div className="flex flex-col gap-6">
          {result !== null ? (
            <>
              <ResultHero label={t("calc.calculators.segments.resultPace")} value={formatPace(result.paceSecPerKm)} unit={t("calc.common.perKm")} />
              <ResultList
                items={[
                  { label: t("calc.calculators.segments.totalDistance"), value: formatDistance(result.distanceKm, 2), unit: t("calc.common.km") },
                  { label: t("calc.calculators.segments.totalTime"), value: formatDuration(result.timeSeconds) },
                  { label: t("calc.calculators.segments.speed"), value: formatDecimal(result.speedKmh, 1), unit: t("calc.common.kmh") },
                ]}
              />
            </>
          ) : started.length > 0 ? (
            <ResultNote>{t("calc.calculators.segments.incomplete")}</ResultNote>
          ) : (
            <ResultEmpty text={t("calc.calculators.segments.empty")} />
          )}
        </div>
      }
    />
  );
}
