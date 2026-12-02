"use client";

import { useState } from "react";
import { yasso800 } from "@wydolni/core/yasso-800";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, TimeField } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";

/** „Yasso 800”: średni czas 800 m → orientacyjny czas maratonu (reguła kciuka). Liczy @wydolni/core. */
export function Yasso800Calc() {
  const base = "calc.calculators.yasso800";
  const [time, setTime] = useState("");
  const seconds = clockValue(time);
  const r = seconds !== null ? yasso800(seconds) : null;

  return (
    <CalcLayout
      inputs={<TimeField label={t(`${base}.timeLabel`)} hint={t(`${base}.timeHint`)} value={time} onChange={setTime} />}
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(r.marathonSeconds)} />
            <ResultList
              items={[
                { label: t(`${base}.repeatPace`), value: formatPace(r.repeatPaceSPerKm), unit: "/km" },
                { label: t(`${base}.recovery`), value: formatDuration(r.recoverySeconds) },
              ]}
            />
            <ResultNote>{t(`${base}.note`)}</ResultNote>
          </div>
        ) : seconds !== null ? (
          <ResultNote tone="warn">{t(`${base}.invalid`)}</ResultNote>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
