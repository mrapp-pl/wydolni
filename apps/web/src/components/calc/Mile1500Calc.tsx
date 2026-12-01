"use client";

import { useState } from "react";
import { from1500ToMile, mileTo1500 } from "@wydolni/core/mile-1500";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, Segmented, TimeField, clockValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

type Direction = "fromMile" | "from1500";

/** „Mila i 1500 m”: czas jednego dystansu → czas drugiego w tym samym tempie. Liczy @wydolni/core. */
export function Mile1500Calc() {
  const base = "calc.calculators.mile1500";
  const [direction, setDirection] = useState<Direction>("fromMile");
  const [time, setTime] = useState("");

  const seconds = clockValue(time);
  const r = seconds === null ? null : direction === "fromMile" ? mileTo1500(seconds) : from1500ToMile(seconds);
  const hero = r ? (direction === "fromMile" ? r.seconds1500 : r.mileSeconds) : 0;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t(`${base}.direction`)}
            value={direction}
            onChange={setDirection}
            options={[
              { value: "fromMile", label: t(`${base}.fromMile`) },
              { value: "from1500", label: t(`${base}.from1500`) },
            ]}
          />
          <TimeField label={t(direction === "fromMile" ? `${base}.mileLabel` : `${base}.time1500Label`)} value={time} onChange={setTime} hint={t(`${base}.timeHint`)} />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(direction === "fromMile" ? `${base}.result1500` : `${base}.resultMile`)} value={formatDuration(hero)} />
            <ResultList
              items={[
                { label: t(`${base}.pace`), value: formatPace(r.paceSecPerKm), unit: "/km" },
                { label: t(`${base}.difference`), value: formatDuration(r.differenceSeconds) },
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
