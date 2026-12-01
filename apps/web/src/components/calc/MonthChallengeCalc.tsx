"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { formatDecimal } from "@wydolni/core/calculators";
import { todayLocal } from "@wydolni/core/calendar";
import { MONTH_CHALLENGE_MAX_KM, monthlyChallengePlan } from "@wydolni/core/month-challenge";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, LiveAnnounce, SelectField, numberValue } from "./fields";
import { ResultEmpty, ResultHero, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

const base = "calc.calculators.monthChallenge";
const subscribeNever = () => () => undefined;

const MONTHS = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const monthOptions = MONTHS.map((label, i) => ({ value: String(i + 1), label }));
const runsOptions = ["1", "2", "3", "4", "5", "6", "7"].map((value) => ({ value, label: value }));

/** Najbliższe wystąpienie miesiąca (1–12): bieżący rok, a jeśli miesiąc już minął — następny. */
export function monthDate(month: number, today: string): string {
  const year = Number(today.slice(0, 4));
  const current = Number(today.slice(5, 7));
  return `${month < current ? year + 1 : year}-${String(month).padStart(2, "0")}-01`;
}

const plShort = (iso: string) => `${Number(iso.slice(8, 10))}.${iso.slice(5, 7)}`;

/** „Wyzwanie miesięczne”: cel km w miesiącu → km na tydzień i bieg. Liczy @wydolni/core (monthlyChallengePlan). */
export function MonthChallengeCalc() {
  const [goal, setGoal] = useState("");
  const [month, setMonth] = useState<string | null>(null);
  const [runs, setRuns] = useState("4");
  // „Dziś” po zamontowaniu — strona statyczna nie rozjeżdża się z klientem.
  const today = useSyncExternalStore(subscribeNever, () => todayLocal(), () => null);

  useLinkState("monthChallenge", (s) => {
    setGoal(s.goal ?? "");
    setMonth(s.month ?? null);
    setRuns(s.runs ?? "4");
  });

  // Domyślnie następny miesiąc (po 20. dniu) albo bieżący — wyzwania zwykle zaczyna się od 1.
  const defaultMonth = today ? String(Number(today.slice(5, 7)) + (Number(today.slice(8, 10)) > 20 ? 1 : 0)) : "1";
  const monthValue = String(((Number(month ?? defaultMonth) - 1) % 12) + 1);
  const goalKm = numberValue(goal, 0, MONTH_CHALLENGE_MAX_KM);
  const plan =
    goalKm !== null && today
      ? monthlyChallengePlan({ goalKm, month: monthDate(Number(monthValue), today), runsPerWeek: Number(runs) })
      : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField
            label={t(`${base}.goalLabel`)}
            hint={t(`${base}.goalHint`)}
            value={goal}
            onChange={setGoal}
            error={t(`${base}.goalError`)}
            valid={goalKm !== null}
            inputMode="decimal"
          />
          <SelectField label={t(`${base}.monthLabel`)} value={monthValue} options={monthOptions} onChange={setMonth} />
          <SelectField label={t(`${base}.runsLabel`)} value={runs} options={runsOptions} onChange={setRuns} />
        </>
      }
      result={
        plan && goalKm !== null ? (
          <div className="flex flex-col gap-4">
            <LiveAnnounce>{formatDecimal(plan.kmPerWeek, 1)}</LiveAnnounce>
            <ResultHero
              label={t(`${base}.result`)}
              value={formatDecimal(plan.kmPerWeek, 1)}
              unit="km"
              note={t(`${base}.resultNote`, { km: formatDecimal(plan.kmPerRun, 1), runs: plan.totalRuns, day: formatDecimal(plan.kmPerDay, 1) })}
            />
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[
                { label: t(`${base}.colWeek`) },
                { label: t(`${base}.colDays`), numeric: true, wideOnly: true },
                { label: t(`${base}.colRuns`), numeric: true },
                { label: t(`${base}.colKm`), numeric: true },
              ]}
              rows={plan.weeks.map((w) => [`${plShort(w.from)}–${plShort(w.to)}`, w.days, w.runs, formatDecimal(w.km, 1)])}
            />
            <ShareResult id="monthChallenge" state={{ goal, month: monthValue, runs }} />
            <p className="text-md text-ink">
              <Link href="/plan-na-cel" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                {t(`${base}.planCta`)}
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
