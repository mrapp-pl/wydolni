"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { outfitFor, OUTFIT_RANGE, type OutfitRain } from "@wydolni/core/outfit";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, Segmented } from "./fields";
import { ResultEmpty, ResultHero } from "./results";

/** Liczba z zakresu, także 0 i ujemna (parseDecimal nie zna minusa); puste i błędne to null. */
export function rangeValue(text: string, min: number, max: number): number | null {
  const trimmed = text.trim().replace("−", "-");
  const negative = trimmed.startsWith("-");
  const n = parseDecimal(negative ? trimmed.slice(1) : trimmed);
  if (n === null) return null;
  const value = negative ? -n : n;
  return value >= min && value <= max ? value : null;
}

/** „Co założyć na bieg”: ubiór z temperatury, wiatru i opadu. Liczy wyłącznie @wydolni/core. Bez zapisu danych. */
export function OutfitCalc() {
  const [temp, setTemp] = useState("");
  const [wind, setWind] = useState("");
  const [rain, setRain] = useState<OutfitRain>("none");

  const base = "calc.calculators.outfit";
  const tempC = rangeValue(temp, OUTFIT_RANGE.tempC.min, OUTFIT_RANGE.tempC.max);
  const windKmh = rangeValue(wind, OUTFIT_RANGE.windKmh.min, OUTFIT_RANGE.windKmh.max);
  const outfit = tempC !== null && windKmh !== null ? outfitFor({ tempC, windKmh, rain }) : null;
  const join = (items: string[]) => (items.length > 0 ? items.join(", ") : t(`${base}.none`));

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.tempLabel`)} hint={t(`${base}.tempHint`)} value={temp} onChange={setTemp} error={t(`${base}.tempError`)} valid={tempC !== null} inputMode="text" />
          <CalcField label={t(`${base}.windLabel`)} hint={t(`${base}.windHint`)} value={wind} onChange={setWind} error={t(`${base}.windError`)} valid={windKmh !== null} inputMode="decimal" />
          <Segmented
            label={t(`${base}.rainLabel`)}
            value={rain}
            onChange={setRain}
            options={[
              { value: "none", label: t(`${base}.rainNone`) },
              { value: "light", label: t(`${base}.rainLight`) },
              { value: "heavy", label: t(`${base}.rainHeavy`) },
            ]}
          />
        </>
      }
      result={
        outfit ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.feelsLike`)} value={formatDecimal(outfit.feelsLikeC, 1)} unit="°C" note={`${t(`${base}.dressFor`)} ${formatDecimal(outfit.dressForC, 1)} °C`} />
            <dl className="flex flex-col">
              {(
                [
                  ["top", outfit.top],
                  ["bottom", outfit.bottom],
                  ["head", outfit.head],
                  ["hands", outfit.hands],
                ] as const
              ).map(([key, items]) => (
                <div key={key} className="flex flex-col gap-0.5 border-b border-line py-2">
                  <dt className="text-md text-muted">{t(`${base}.${key}`)}</dt>
                  <dd className="text-md font-medium text-ink">{join(items)}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
