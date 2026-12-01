import { daysBetween, isIsoDate } from "./calendar";

export interface StartCountdown {
  /** `future` — start dopiero będzie, `today` — start dziś, `past` — data już minęła */
  status: "future" | "today" | "past";
  /** liczba dni do startu (0 dla `today`, ujemna dla `past`) */
  totalDays: number;
  /** pełne tygodnie do startu (0 dla `today`/`past`) */
  weeks: number;
  /** dni ponad pełne tygodnie (0–6; 0 dla `today`/`past`) */
  days: number;
}

/**
 * Odliczanie do startu: czysta arytmetyka dni kalendarzowych (`YYYY-MM-DD`, dni lokalne — zmiana czasu nie ma wpływu,
 * bo liczymy daty, a nie godziny). Bez oceny przygotowania. `null` dla niepoprawnej daty.
 */
export function startCountdown(today: string, startDate: string): StartCountdown | null {
  if (!isIsoDate(today) || !isIsoDate(startDate)) return null;
  const totalDays = daysBetween(today, startDate);
  if (totalDays === 0) return { status: "today", totalDays, weeks: 0, days: 0 };
  if (totalDays < 0) return { status: "past", totalDays, weeks: 0, days: 0 };
  return { status: "future", totalDays, weeks: Math.floor(totalDays / 7), days: totalDays % 7 };
}
