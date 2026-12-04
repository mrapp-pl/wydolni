"use client";

import { useState } from "react";
import { nextMonday, todayLocal } from "@wydolni/core/calendar";
import { WEEKLY_SLOTS_MAX_WEEKS, weeklySlotsToIcs } from "@wydolni/core/weekly-slots-ics";
import { parseClockTime } from "@wydolni/core/race-day";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { StickyAction } from "@/components/ui/StickyAction";
import { downloadBlob } from "../../lib/download";
import { fieldClass } from "./fields";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const WEEK_OPTIONS = [4, 8, 12] as const;

/** „Moje stałe terminy”: dni + godzina → plik .ics z cotygodniowym przypomnieniem. Tylko w przeglądarce, bez zapisu i konta. */
export function WeeklySlotsTool() {
  const [days, setDays] = useState<number[]>([2, 4, 6]);
  const [time, setTime] = useState("18:00");
  const [weeks, setWeeks] = useState<number>(4);
  const [planB, setPlanB] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    if (days.length === 0) return setError(t("calc.couchChallenge.slots.noDays"));
    const minutes = parseClockTime(time);
    if (minutes === null || minutes >= 1440) return setError(t("calc.couchChallenge.slots.badTime"));
    const result = weeklySlotsToIcs(
      days.map((weekday) => ({ weekday, time, durationMin: 45, label: t("calc.couchChallenge.slots.eventLabel") })),
      { from: nextMonday(todayLocal()), weeks: Math.min(weeks, WEEKLY_SLOTS_MAX_WEEKS), note: planB ? t("calc.couchChallenge.slots.planBNote") : undefined },
      new Date(),
    );
    if (!result.ok) return setError(t("calc.couchChallenge.slots.failed"));
    setError(null);
    downloadBlob(new Blob([result.ics], { type: "text/calendar;charset=utf-8" }), t("calc.couchChallenge.slots.fileName"));
    setDone(result.eventCount);
  };

  return (
    <form onSubmit={submit} aria-label={t("calc.couchChallenge.slots.formLabel")} className="flex flex-col gap-4" noValidate>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium text-ink">{t("calc.couchChallenge.slots.days")}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {WEEKDAYS.map((d) => (
            <label key={d} className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 text-md text-ink">
              <input type="checkbox" checked={days.includes(d)} onChange={() => toggle(d)} className="size-5" />
              {t(`plany.weekdays.d${d}` as MessageKey)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="slots-time" className="text-sm font-medium text-ink">{t("calc.couchChallenge.slots.time")}</label>
        <input id="slots-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className={fieldClass} />
      </div>
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="slots-weeks" className="text-sm font-medium text-ink">{t("calc.couchChallenge.slots.weeks")}</label>
        <select id="slots-weeks" value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className={fieldClass}>
          {WEEK_OPTIONS.map((n) => <option key={n} value={n}>{t("calc.couchChallenge.slots.weeksOption", { n })}</option>)}
        </select>
      </div>
      <label className="flex min-h-10 pointer-coarse:min-h-11 max-w-prose items-start gap-3 text-md text-ink">
        <input type="checkbox" checked={planB} onChange={(e) => setPlanB(e.target.checked)} className="mt-1 size-5 shrink-0" />
        <span>{t("calc.couchChallenge.slots.planB")}</span>
      </label>
      <StickyAction><Button type="submit" className="w-full wide:w-auto">{t("calc.couchChallenge.slots.submit")}</Button></StickyAction>
      <div role="alert">
        {error ? <p className="text-md text-bad">{error}</p> : null}
      </div>
      <div role="status">
        {done !== null ? <p className="text-md font-semibold text-ink">{tp("calc.couchChallenge.slots.done", done)}</p> : null}
      </div>
    </form>
  );
}
