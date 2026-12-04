"use client";

import { useState } from "react";
import { formatDecimal, formatDistance, parseDecimalInRange } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { TURNAROUND_MAX_DELTA_PCT, TURNAROUND_MIN_DELTA_PCT, turnaround } from "@wydolni/core/turnaround";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, PaceField, clockValue, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";

/** „Zawrotka”: łączny czas, tempo tam i różnica tempa powrotu → kiedy i gdzie zawrócić. Liczy @wydolni/core. */
export function TurnaroundTool() {
  const base = "calc.turnaround";
  const [total, setTotal] = useState("");
  const [pace, setPace] = useState("");
  const [delta, setDelta] = useState("0");

  const totalSeconds = clockValue(total);
  const paceSeconds = paceValue(pace, "km");
  const deltaPct = delta.trim() === "" ? 0 : parseDecimalInRange(delta, TURNAROUND_MIN_DELTA_PCT, TURNAROUND_MAX_DELTA_PCT);
  const result =
    totalSeconds !== null && paceSeconds !== null && deltaPct !== null
      ? turnaround({ totalSeconds, outPaceSecPerKm: paceSeconds, returnDeltaPct: deltaPct })
      : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid max-w-2xl items-start gap-3 sm:grid-cols-3">
        <CalcField label={t(`${base}.total`)} hint={t(`${base}.totalHint`)} value={total} onChange={setTotal} placeholder={t("calc.common.timePlaceholder")} error={t("calc.common.errors.time")} valid={total === "" || totalSeconds !== null} />
        <PaceField value={pace} onChange={setPace} unit="km" />
        <CalcField label={t(`${base}.delta`)} hint={t(`${base}.deltaHint`)} value={delta} onChange={setDelta} error={t(`${base}.deltaError`)} valid={deltaPct !== null} />
      </div>
      {result ? (
        <div className="flex max-w-xl flex-col gap-4">
          <ResultHero
            label={t(`${base}.resultLabel`)}
            value={formatDuration(result.outSeconds)}
            note={t(`${base}.resultNote`, { km: formatDistance(result.outKm, 2), total: formatDecimal(result.totalKm, 2) })}
          />
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[
              { label: "" },
              { label: t(`${base}.colTime`), numeric: true },
              { label: t(`${base}.colPace`), numeric: true },
              { label: t(`${base}.colDistance`), numeric: true },
            ]}
            rows={[
              [t(`${base}.colOut`), formatDuration(result.outSeconds), `${formatPace(paceSeconds ?? 0)} /km`, `${formatDistance(result.outKm, 2)} km`],
              [t(`${base}.colBack`), formatDuration(result.backSeconds), `${formatPace(result.backPaceSecPerKm)} /km`, `${formatDistance(result.outKm, 2)} km`],
            ]}
          />
          <ResultNote>{t(`${base}.note`)}</ResultNote>
        </div>
      ) : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
