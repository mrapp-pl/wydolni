"use client";

import { useState } from "react";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { YASSO_RANGE, yasso800 } from "@wydolni/core/yasso-800";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** „Yasso 800”: średni czas odcinka 800 m → orientacyjny czas maratonu, jego tempo, tempo odcinków i przerwa. Liczy @wydolni/core. */
export function YassoCalc() {
  const base = "calc.calculators.yasso";
  const [rep, setRep] = useState("");

  const repS = clockValue(rep);
  const inRange = repS !== null && repS >= YASSO_RANGE.repSeconds.min && repS <= YASSO_RANGE.repSeconds.max;
  const result = inRange ? yasso800(repS) : null;

  return (
    <CalcLayout
      inputs={
        <CalcField label={t(`${base}.repLabel`)} hint={t(`${base}.repHint`)} value={rep} onChange={setRep} error={t(`${base}.repError`)} valid={inRange} placeholder={t(`${base}.repPlaceholder`)} />
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(result.marathonSeconds)} />
            <ResultList
              items={[
                { label: t(`${base}.marathonPace`), value: formatPace(result.marathonPaceSPerKm), unit: "/km" },
                { label: t(`${base}.repPace`), value: formatPace(result.repPaceSPerKm), unit: "/km" },
                { label: t(`${base}.recovery`), value: formatDuration(result.recoverySeconds) },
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
