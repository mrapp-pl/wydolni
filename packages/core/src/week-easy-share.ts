// Udział spokojnego biegania (czas w strefie spokojnej z tętna) w każdym z 8 tygodni tabeli na Trendach (#2171).
// Ta sama definicja co karta „Wysiłek w tym tygodniu” (`weekEffortShare`, #1619): tydzień bez co najmniej dwóch biegów
// z tętnem = brak wartości (nigdy 0). Sam opis bez celu; zdanie tylko przy wyraźnym spadku w ostatnich tygodniach.

import { weekEffortShare, type TimeInZones } from "./activity-analysis";
import { addDays } from "./calendar";

export const WEEK_EASY_SHARE = {
  /** tygodni na początku i na końcu porównywanych w zdaniu */
  compareWeeks: 3,
  /** minimum tygodni z wartością w każdej z dwóch grup */
  minWeeksPerGroup: 2,
  /** spadek średniego udziału (punkty procentowe), od którego pokazujemy zdanie */
  dropPoints: 10,
} as const;

export interface EasyShareActivity {
  /** lokalny dzień YYYY-MM-DD */
  date: string;
  /** wynik `timeInHrBands` dla biegu; null bez tętna albo bez stref */
  zones: TimeInZones | null;
}

/** Udział spokojnego czasu (0–100, całe procenty) w każdym tygodniu od `weekStarts` (poniedziałki); null bez danych. */
export function weeklyEasyShare(weekStarts: readonly string[], activities: readonly EasyShareActivity[]): (number | null)[] {
  return weekStarts.map((start) => {
    const end = addDays(start, 6);
    const share = weekEffortShare(activities.filter((a) => a.date >= start && a.date <= end).map((a) => a.zones));
    return share ? Math.round(share.easyShare * 100) : null;
  });
}

export interface EasyShareDrop {
  /** średni udział w pierwszych tygodniach i w ostatnich (całe procenty) */
  fromPct: number;
  toPct: number;
}

/**
 * Wyraźny spadek: średnia z ostatnich `compareWeeks` tygodni (bez bieżącego, niepełnego) niższa o ≥ `dropPoints`
 * punktów niż z pierwszych. Każda grupa potrzebuje co najmniej `minWeeksPerGroup` tygodni z wartością; inaczej null.
 */
export function easyShareDrop(pcts: readonly (number | null)[], lastIsCurrent = true): EasyShareDrop | null {
  const C = WEEK_EASY_SHARE;
  const finished = lastIsCurrent ? pcts.slice(0, -1) : [...pcts];
  if (finished.length < C.compareWeeks * 2) return null;
  const avg = (xs: readonly (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null);
    return v.length >= C.minWeeksPerGroup ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const from = avg(finished.slice(0, C.compareWeeks));
  const to = avg(finished.slice(-C.compareWeeks));
  if (from === null || to === null || from - to < C.dropPoints) return null;
  return { fromPct: Math.round(from), toPct: Math.round(to) };
}
