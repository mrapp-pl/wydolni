"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { shoeCost, SHOE_COST_RANGE } from "@wydolni/core/shoe-cost";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Number from a field within [min, max]; null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Koszt kilometra w butach”: cena + oczekiwany przebieg + km w tygodniu → zł/km, koszt 10 km, czas życia pary i koszt roczny. Liczy @wydolni/core. */
export function ShoeCostCalc() {
  const base = "calc.calculators.shoeCost";
  const R = SHOE_COST_RANGE;
  const [price, setPrice] = useState("");
  const [life, setLife] = useState("");
  const [weekly, setWeekly] = useState("");

  const priceN = rangedNumber(price, R.priceZl.min, R.priceZl.max);
  const lifeN = rangedNumber(life, R.lifetimeKm.min, R.lifetimeKm.max);
  const weeklyN = rangedNumber(weekly, R.weeklyKm.min, R.weeklyKm.max);
  const r = priceN !== null && lifeN !== null && weeklyN !== null ? shoeCost(priceN, lifeN, weeklyN) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.priceLabel`)} hint={t(`${base}.priceHint`)} value={price} onChange={setPrice} error={t(`${base}.priceError`)} valid={priceN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.lifeLabel`)} hint={t(`${base}.lifeHint`)} value={life} onChange={setLife} error={t(`${base}.lifeError`)} valid={lifeN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.weeklyLabel`)} hint={t(`${base}.weeklyHint`)} value={weekly} onChange={setWeekly} error={t(`${base}.weeklyError`)} valid={weeklyN !== null} inputMode="decimal" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.zlPerKm, 2)} unit={t(`${base}.perKm`)} />
            <ResultList
              items={[
                { label: t(`${base}.per10`), value: formatDecimal(r.zlPer10Km, 2), unit: "zł" },
                { label: t(`${base}.weeks`), value: formatDecimal(r.weeksLasting, 0), unit: t(`${base}.weeksUnit`) },
                { label: t(`${base}.perYear`), value: formatDecimal(r.zlPerYear, 0), unit: "zł" },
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
