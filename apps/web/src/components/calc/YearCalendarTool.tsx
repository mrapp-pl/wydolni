"use client";

import { useState } from "react";
import { dayDotMonth } from "@wydolni/core/activity-format";
import { todayLocal } from "@wydolni/core/calendar";
import { defaultCalendarYear, yearCalendar, type CalendarWeek } from "@wydolni/core/year-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { PrintButton } from "@/components/ui/PrintButton";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { fieldClass } from "./fields";

/** "YYYY-MM-DD" → "D.MM" (rok nie jest potrzebny: nagłówek podaje rok). */
const shortDate = dayDotMonth;
const dates = (w: CalendarWeek): string => t("calc.yearCalendar.dates", { from: shortDate(w.start), to: shortDate(w.end) });

function PrintHalf({ weeks }: { weeks: readonly CalendarWeek[] }) {
  return (
    <table className="w-full border-collapse text-[9pt]">
      <thead>
        <tr>
          <th scope="col" className="border border-black px-1 text-left">{t("calc.yearCalendar.colWeek")}</th>
          <th scope="col" className="border border-black px-1 text-left">{t("calc.yearCalendar.colDates")}</th>
          <th scope="col" className="border border-black px-1 text-left">{t("calc.yearCalendar.colKm")}</th>
          <th scope="col" className="border border-black px-1 text-left">{t("calc.yearCalendar.colNotes")}</th>
        </tr>
      </thead>
      <tbody>
        {weeks.map((w) => (
          <tr key={w.week} className="h-[8.6mm]">
            <th scope="row" className="border border-black px-1 text-left font-semibold">{w.week}</th>
            <td className="border border-black px-1 whitespace-nowrap">{dates(w)}</td>
            <td className="w-[14mm] border border-black" />
            <td className="border border-black" />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** „Kalendarz biegowy”: tygodnie ISO wybranego roku; na ekranie tabela, w druku kartka A4 w dwóch kolumnach. Bez zapisu danych. */
export function YearCalendarTool() {
  const thisYear = defaultCalendarYear(todayLocal());
  const years = [thisYear, thisYear + 1];
  const [year, setYear] = useState(thisYear);
  const weeks = yearCalendar(year);
  const half = Math.ceil(weeks.length / 2);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex max-w-xs flex-col gap-1 print:hidden">
        <label htmlFor="year-calendar-year" className="text-sm font-medium text-ink">{t("calc.yearCalendar.year")}</label>
        <select
          id="year-calendar-year"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className={fieldClass}
        >
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      <p className="text-md text-ink print:hidden">{t("calc.yearCalendar.weeksInfo", { year, weeks: weeks.length })}</p>
      <div className="print:hidden">
        <ScrollRegion label={t("calc.yearCalendar.tableLabel", { year })}>
          <table className="w-full border-collapse text-md">
            <caption className="sr-only">{t("calc.yearCalendar.tableLabel", { year })}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">{t("calc.yearCalendar.colWeek")}</th>
                <th scope="col" className="py-2 pr-3 font-medium">{t("calc.yearCalendar.colDates")}</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.week} className="border-b border-line last:border-b-0">
                  <th scope="row" className="py-1.5 pr-3 text-left font-semibold text-ink">{w.week}</th>
                  <td className="py-1.5 font-numeric text-ink">{dates(w)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      </div>
      <p className="text-sm text-muted print:hidden">{t("calc.yearCalendar.note")}</p>
      <div><PrintButton label={t("calc.yearCalendar.print")} /></div>

      <section className="print-sheet" aria-hidden="true">
        <h2 className="mb-2 text-xl font-bold">{t("calc.yearCalendar.printTitle", { year })}</h2>
        <div className="grid grid-cols-2 gap-4">
          <PrintHalf weeks={weeks.slice(0, half)} />
          <PrintHalf weeks={weeks.slice(half)} />
        </div>
        <PrintFooter path="/narzedzia/kalendarz-biegowy" />
      </section>
    </div>
  );
}
