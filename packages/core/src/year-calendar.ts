// „Kalendarz biegowy” (#1115): siatka tygodni ISO 8601 danego roku do wydruku/odhaczania.
// Tydzień 1 to ten z 4 stycznia; rok ma 52 lub 53 tygodnie. Daty dnia „YYYY-MM-DD” przez ./calendar (bez stref i godzin).

import { addDays, isoWeekday, startOfWeek } from "./calendar";

export const YEAR_CALENDAR_MIN_YEAR = 2000;
export const YEAR_CALENDAR_MAX_YEAR = 2100;

export interface CalendarWeek {
  /** numer tygodnia ISO */
  week: number;
  /** poniedziałek "YYYY-MM-DD" */
  start: string;
  /** niedziela "YYYY-MM-DD" */
  end: string;
}

const pad4 = (year: number): string => String(year).padStart(4, "0");

/** 53 tygodnie ma rok, który zaczyna się w czwartek albo (przestępny) w środę; inne mają 52. */
export function isoWeeksInYear(year: number): 52 | 53 {
  const jan1 = isoWeekday(`${pad4(year)}-01-01`);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return jan1 === 4 || (leap && jan1 === 3) ? 53 : 52;
}

/** Tygodnie ISO roku (od poniedziałku tygodnia 1). Rok poza zakresem lub niecałkowity = pusta lista. */
export function yearCalendar(year: number): CalendarWeek[] {
  if (!Number.isInteger(year) || year < YEAR_CALENDAR_MIN_YEAR || year > YEAR_CALENDAR_MAX_YEAR) return [];
  const first = startOfWeek(`${pad4(year)}-01-04`);
  return Array.from({ length: isoWeeksInYear(year) }, (_, i) => {
    const start = addDays(first, i * 7);
    return { week: i + 1, start, end: addDays(start, 6) };
  });
}

/** Rok domyślnie proponowany: od listopada — następny (sezon noworoczny), wcześniej bieżący. `today` = "YYYY-MM-DD". */
export function defaultCalendarYear(today: string): number {
  const year = Number(today.slice(0, 4));
  return Number(today.slice(5, 7)) >= 11 ? year + 1 : year;
}
