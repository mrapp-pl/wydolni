// Karta „Mój tydzień” do udostępnienia: jedyne pola, które wolno narysować na obrazku. Lista jest zamknięta —
// bez mapy, tętna, wagi, snu, kalorii i regeneracji, a dane ze Stravy nie wchodzą do karty w ogóle.
// Liczby pochodzą z `weekRecap`; tu tylko wybór pól i tekst do wyświetlenia.

import { formatKm } from "./plan-week";
import { pluralPl } from "./text";
import type { WeekRecap } from "./week-recap";

/** Wszystko, co może trafić na obraz. Test pilnuje, żeby ta lista się nie rozrosła o dane zdrowotne. */
export const WEEK_SHARE_FIELDS = ["weekStart", "km", "sessions", "longestKm", "streakWeeks"] as const;

export interface WeekShareCard {
  /** poniedziałek tygodnia, YYYY-MM-DD */
  weekStart: string;
  /** km biegu, po przecinku jak w aplikacji („12,5”) */
  km: string;
  sessions: number;
  /** najdłuższy bieg (km, tekst) albo null, gdy brak */
  longestKm: string | null;
  /** seria tygodni z bieganiem; null gdy < 2 (nie chwalimy się jedynką) */
  streakWeeks: number | null;
}

/** Karta z podsumowania tygodnia; null, gdy w tygodniu nie było treningu (nie ma czym się chwalić). */
export function weekShareCard(recap: WeekRecap, streakWeeks: number): WeekShareCard | null {
  if (recap.doneSessions < 1 || !(recap.doneKm > 0)) return null;
  return {
    weekStart: recap.weekStart,
    km: formatKm(recap.doneKm),
    sessions: recap.doneSessions,
    longestKm: recap.longestKm > 0 ? formatKm(recap.longestKm) : null,
    streakWeeks: Number.isInteger(streakWeeks) && streakWeeks >= 2 ? streakWeeks : null,
  };
}

/**
 * Plain-text version of the week card for the phone share sheet. Built only from the closed card fields
 * (no heart rate, weight, kcal, map or Strava-derived data) and carries no link.
 */
export function weekShareText(card: WeekShareCard): string {
  const sessions = `${card.sessions} ${pluralPl(card.sessions, "trening", "treningi", "treningów")}`;
  const parts = [`${sessions}, ${card.km} km`];
  if (card.longestKm) parts.push(`najdłuższy bieg ${card.longestKm} km`);
  if (card.streakWeeks !== null) parts.push(`${card.streakWeeks} ${pluralPl(card.streakWeeks, "tydzień", "tygodnie", "tygodni")} biegania z rzędu`);
  return `Mój tydzień biegowy: ${parts.join(", ")}.`;
}

/** Plain-text race countdown for the share sheet; null for a race in the past or a non-integer day count. */
export function raceCountdownShareText(days: number): string | null {
  if (!Number.isInteger(days) || days < 0) return null;
  if (days === 0) return "Dziś mój start!";
  return `Do mojego startu zostało ${days} ${pluralPl(days, "dzień", "dni", "dni")}.`;
}
