"use client";

import { useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { type RunWalkStart, validTrainingDays, DEFAULT_TRAINING_DAYS } from "@wydolni/core/run-walk";
import { runWalkPlanToIcs } from "@wydolni/core/run-walk-ics";
import type { MessageKey } from "@wydolni/ui-tokens/i18n";
import { createScopedT, createScopedTp, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { downloadBlob } from "../../lib/download";
import { runWalkIcsLabels } from "./run-walk-ics-labels";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const field = "min-h-11 rounded-control border border-line-strong bg-surface px-3 text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0";
const STARTS: readonly [RunWalkStart, MessageKey][] = [
  ["zero", "plans.zero5k.ics.startZero"],
  ["break_long", "plans.zero5k.ics.startBreakLong"],
  ["break_short", "plans.zero5k.ics.startBreakShort"],
];

/** "7 grudnia 2026" z daty RRRR-MM-DD (nazwy miesięcy ze słownika `plan.monthGenitive`). */
export function longDate(date: string, t: ReturnType<typeof createScopedT>): string {
  return `${Number(date.slice(8, 10))} ${t(`plan.monthGenitive.m${Number(date.slice(5, 7))}` as MessageKey)} ${date.slice(0, 4)}`;
}

/** „Dodaj plan do kalendarza”: dni + godzina → plik .ics z treningami marszobiegu. Tylko w przeglądarce, bez zapisu i konta. */
/** `messages` = pickMessages(["plans.zero5k.ics", "plan.monthGenitive"]) ze strony (serwer). */
export function RunWalkIcsTool({ messages }: { messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const tp = createScopedTp(messages);
  const [start, setStart] = useState<RunWalkStart>("zero");
  const [days, setDays] = useState<number[]>([...DEFAULT_TRAINING_DAYS]);
  const [time, setTime] = useState("18:00");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort((a, b) => a - b)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    if (!validTrainingDays(days)) return setError(t("plans.zero5k.ics.badDays"));
    const result = runWalkPlanToIcs(
      {
        start,
        today: todayLocal(),
        days,
        time,
        labels: runWalkIcsLabels(t),
      },
      new Date(),
    );
    if (!result.ok) return setError(t(result.issue === "time" ? "plans.zero5k.ics.badTime" : result.issue === "days" ? "plans.zero5k.ics.badDays" : "plans.zero5k.ics.failed"));
    setError(null);
    downloadBlob(new Blob([result.ics], { type: "text/calendar;charset=utf-8" }), t("plans.zero5k.ics.fileName"));
    setDone(tp("plans.zero5k.ics.done", result.eventCount, { start: longDate(result.start, t), end: longDate(result.end, t) }));
  };

  return (
    <form onSubmit={submit} aria-label={t("plans.zero5k.ics.title")} className="flex flex-col gap-4" noValidate>
      <div className="flex max-w-md flex-col gap-1">
        <label htmlFor="rw-ics-start" className="text-sm font-medium text-ink">{t("plans.zero5k.ics.startLabel")}</label>
        <select id="rw-ics-start" value={start} onChange={(e) => setStart(e.target.value as RunWalkStart)} className={field}>
          {STARTS.map(([v, key]) => <option key={v} value={v}>{t(key)}</option>)}
        </select>
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-medium text-ink">{t("plans.zero5k.ics.daysLegend")}</legend>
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
        <label htmlFor="rw-ics-time" className="text-sm font-medium text-ink">{t("plans.zero5k.ics.timeLabel")}</label>
        <input id="rw-ics-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
      </div>
      <div><Button type="submit">{t("plans.zero5k.ics.submit")}</Button></div>
      <div role="alert">
        {error ? <p className="text-md text-bad">{error}</p> : null}
      </div>
      <div role="status">
        {done ? <p className="text-md font-semibold text-ink">{done}</p> : null}
      </div>
    </form>
  );
}
