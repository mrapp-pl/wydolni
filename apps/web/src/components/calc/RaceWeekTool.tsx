"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { parseRaceDate, raceWeekPlan } from "@wydolni/core/race-week";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { CalcField } from "./fields";
import { RACE_WEEK_LINKS } from "./race-week-links";
import { ResultEmpty, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

const PATH = "/narzedzia/tydzien-startu";
const base = "calc.raceWeek";

const subscribeNever = () => () => {};

const dateLabel = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

/** „Tydzień startu”: data startu → lista 8 dni (−7…0) z linkiem do narzędzia przy każdym. Liczy @wydolni/core. */
export function RaceWeekTool() {
  const [text, setText] = useState("");
  // „dziś” tylko w przeglądarce (null w HTML z serwera i przy hydratacji), żeby nie było różnicy między serwerem a klientem
  const today = useSyncExternalStore(subscribeNever, () => todayLocal(), () => null);

  useLinkState("raceWeek", (s) => setText(s.date ?? ""));

  const raceDate = parseRaceDate(text);
  const plan = raceDate && today ? raceWeekPlan(raceDate, today) : null;
  const past = plan !== null && plan.daysUntil < 0;
  const dayLabel = (daysBefore: number) =>
    daysBefore === 0 ? t(`${base}.dayZero`) : daysBefore === 1 ? t(`${base}.dayOne`) : t(`${base}.daysBefore`, { count: String(daysBefore) });

  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-xs print:hidden">
        <CalcField label={t(`${base}.date`)} value={text} onChange={setText} placeholder={t(`${base}.dateHint`)} error={t(`${base}.dateError`)} valid={text === "" || raceDate !== null} />
      </div>
      {past ? <p className="max-w-prose text-md text-ink">{t(`${base}.pastNotice`)}</p> : null}
      {plan && !past ? (
        <div className="pace-band flex max-w-3xl flex-col gap-3">
          <p className="hidden text-lg font-bold print:block">
            {t(`${base}.printTitle`)}: {dateLabel(plan.raceDate)}.{plan.raceDate.slice(0, 4)}
          </p>
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[{ label: t(`${base}.colDay`) }, { label: t(`${base}.colDate`) }, { label: t(`${base}.colTask`) }]}
            rows={plan.days.map((d) => [
              dayLabel(d.daysBefore),
              `${t(`${base}.weekdays.d${d.weekday}` as never)} ${dateLabel(d.date)}`,
              <span key={d.date} className="flex flex-col gap-1">
                <span>{t(`${base}.tasks.${d.task}`)}</span>
                <Link href={RACE_WEEK_LINKS[d.task]} className="text-sm text-accent underline print:hidden">
                  {t(`${base}.open`)}
                </Link>
              </span>,
            ])}
          />
          <p className="text-sm text-muted">{t(`${base}.note`)}</p>
          <PrintFooter path={PATH} />
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <Button type="button" onClick={() => window.print()}>
              {t(`${base}.print`)}
            </Button>
          </div>
          <ShareResult id="raceWeek" state={{ date: plan.raceDate }} />
        </div>
      ) : past ? null : (
        <ResultEmpty text={t(`${base}.empty`)} />
      )}
    </div>
  );
}
