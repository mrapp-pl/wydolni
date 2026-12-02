import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { shoeCost, SHOE_COST_RANGE } from "@wydolni/core/shoe-cost";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, ResultEmpty, ResultHero, ResultRow } from "./parts";

// Wzór: apps/web/src/components/calc/ShoeCostCalc.tsx. Liczy wyłącznie shoeCost z @wydolni/core.

/** Number within [min, max] inclusive; null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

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
    <>
      <Card>
        <CalcInput label={t(`${base}.priceLabel`)} hint={t(`${base}.priceHint`)} value={price} onChange={setPrice} error={t(`${base}.priceError`)} valid={priceN !== null} keyboard="decimal" />
        <CalcInput label={t(`${base}.lifeLabel`)} hint={t(`${base}.lifeHint`)} value={life} onChange={setLife} error={t(`${base}.lifeError`)} valid={lifeN !== null} keyboard="decimal" />
        <CalcInput label={t(`${base}.weeklyLabel`)} hint={t(`${base}.weeklyHint`)} value={weekly} onChange={setWeekly} error={t(`${base}.weeklyError`)} valid={weeklyN !== null} keyboard="decimal" />
      </Card>

      <Card accessibilityLiveRegion="polite">
        {r === null ? (
          <ResultEmpty text={t(`${base}.empty`)} />
        ) : (
          <>
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.zlPerKm, 2)} unit={t(`${base}.perKm`)} />
            <ResultRow first cells={[t(`${base}.per10`), `${formatDecimal(r.zlPer10Km, 2)} zł`]} />
            <ResultRow cells={[t(`${base}.weeks`), `${formatDecimal(r.weeksLasting, 0)} ${t(`${base}.weeksUnit`)}`]} />
            <ResultRow cells={[t(`${base}.perYear`), `${formatDecimal(r.zlPerYear, 0)} zł`]} />
          </>
        )}
      </Card>
    </>
  );
}
