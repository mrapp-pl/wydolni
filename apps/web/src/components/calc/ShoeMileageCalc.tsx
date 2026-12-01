"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { todayLocal } from "@wydolni/core/calendar";
import { SHOE_DEFAULTS, shoeReplacementForecast } from "@wydolni/core/shoes";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, LiveAnnounce, numberValue } from "./fields";
import { ResultEmpty, ResultHero, ResultNote } from "./results";

const base = "calc.calculators.shoeMileage";
const MAX_KM = 20000;

/** Przebieg może być 0 (nowe buty), więc nie przez `numberValue` (wymaga > 0). */
const mileageValue = (text: string): number | null => {
  const n = parseDecimal(text);
  return n !== null && n >= 0 && n <= MAX_KM ? n : null;
};

/** „RRRR-MM-DD” → „D.MM.RRRR” (polski zapis daty, bez stref czasowych). */
const plDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${Number(d)}.${m}.${y}`;
};

/** Kiedy buty osiągną orientacyjny limit przebiegu. Liczy @wydolni/core (shoeReplacementForecast). */
export function ShoeMileageCalc() {
  const [current, setCurrent] = useState("");
  const [weekly, setWeekly] = useState("");
  const [limit, setLimit] = useState(String(SHOE_DEFAULTS.limitKm));

  const currentKm = mileageValue(current);
  const weeklyKm = numberValue(weekly, 0, 500);
  const limitKm = numberValue(limit, 0, MAX_KM);
  const forecast =
    currentKm !== null && weeklyKm !== null && limitKm !== null
      ? shoeReplacementForecast({ currentKm, weeklyKm, limitKm, today: todayLocal() })
      : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField
            label={t(`${base}.currentLabel`)}
            hint={t(`${base}.currentHint`)}
            value={current}
            onChange={setCurrent}
            error={t(`${base}.currentError`)}
            valid={currentKm !== null}
            inputMode="decimal"
          />
          <CalcField
            label={t(`${base}.weeklyLabel`)}
            hint={t(`${base}.weeklyHint`)}
            value={weekly}
            onChange={setWeekly}
            error={t(`${base}.weeklyError`)}
            valid={weeklyKm !== null}
            inputMode="decimal"
          />
          <CalcField
            label={t(`${base}.limitLabel`)}
            hint={t(`${base}.limitHint`, { km: SHOE_DEFAULTS.limitKm })}
            value={limit}
            onChange={setLimit}
            error={t(`${base}.limitError`)}
            valid={limitKm !== null}
            inputMode="decimal"
          />
        </>
      }
      result={
        forecast && limitKm !== null ? (
          <div className="flex flex-col gap-4">
            {forecast.reached ? (
              <ResultNote tone="warn">{t(`${base}.reached`, { limit: formatDecimal(limitKm, 0) })}</ResultNote>
            ) : (
              <>
                <LiveAnnounce>{plDate(forecast.date)}</LiveAnnounce>
                <ResultHero
                  label={t(`${base}.result`)}
                  value={plDate(forecast.date)}
                  note={t(`${base}.resultNote`, {
                    weeks: formatDecimal(forecast.weeks, 1),
                    km: formatDecimal(forecast.remainingKm, 0),
                    limit: formatDecimal(limitKm, 0),
                  })}
                />
              </>
            )}
            <p className="text-md text-ink">
              <Link href="/app/buty" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {t(`${base}.diaryCta`)}
              </Link>
            </p>
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
