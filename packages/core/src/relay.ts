// Sztafeta (#948): zmiany o różnych dystansach i tempach → czas każdej zmiany, godziny przekazań i suma zespołu.
// Czyste funkcje, bez zapisu; stan do linku w adresie (bez imion — zmiany są numerowane).
// Czas zmiany zaokrąglany do pełnej sekundy (suma zmian = czas zespołu, bez „4:60”). Import: `@wydolni/core/relay`.

import { parseClockTime } from "./race-day";
import { formatDuration, formatPace } from "./time";

export const RELAY_MAX_LEGS = 20;
export const RELAY_MIN_PACE_S = 120; // 2:00/km
export const RELAY_MAX_PACE_S = 1200; // 20:00/km
export const RELAY_MIN_KM = 0.1;
export const RELAY_MAX_KM = 50;

export interface RelayLegInput {
  distanceKm: number;
  /** tempo w s/km */
  paceSPerKm: number;
}

export interface RelayLeg extends RelayLegInput {
  /** numer zmiany od 1 */
  index: number;
  /** czas zmiany, pełne sekundy */
  seconds: number;
  /** godzina wejścia na zmianę ("HH:MM:SS"), gdy podano start; null bez startu */
  startClock: string | null;
  /** godzina przekazania pałeczki */
  endClock: string | null;
  /** przekazanie po północy (dni od startu) */
  endDayOffset: number;
}

export interface RelayPlan {
  legs: RelayLeg[];
  totalKm: number;
  totalSeconds: number;
  /** średnie tempo zespołu (s/km) */
  avgPaceSPerKm: number;
}

export type RelayIssue = "no_legs" | "too_many_legs" | "distance" | "pace" | "start_time";

function clockWithSeconds(startMin: number, offsetS: number): { text: string; dayOffset: number } {
  const total = startMin * 60 + offsetS;
  const dayOffset = Math.floor(total / 86400);
  const inDay = total - dayOffset * 86400;
  const h = Math.floor(inDay / 3600);
  const m = Math.floor((inDay % 3600) / 60);
  const s = inDay % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return { text: `${p(h)}:${p(m)}:${p(s)}`, dayOffset };
}

/** Plan sztafety; `startTime` ("HH:MM") opcjonalny — bez niego bez godzin przekazań. Zwraca powód zamiast wyjątku. */
export function relayPlan(legs: readonly RelayLegInput[], startTime?: string | null): RelayPlan | { issue: RelayIssue } {
  if (legs.length === 0) return { issue: "no_legs" };
  if (legs.length > RELAY_MAX_LEGS) return { issue: "too_many_legs" };
  let start: number | null = null;
  if (startTime !== undefined && startTime !== null && startTime.trim() !== "") {
    start = parseClockTime(startTime);
    if (start === null || start >= 1440) return { issue: "start_time" };
  }
  let elapsed = 0;
  let totalKm = 0;
  const out: RelayLeg[] = [];
  for (const [i, leg] of legs.entries()) {
    if (!Number.isFinite(leg.distanceKm) || leg.distanceKm < RELAY_MIN_KM || leg.distanceKm > RELAY_MAX_KM) return { issue: "distance" };
    if (!Number.isFinite(leg.paceSPerKm) || leg.paceSPerKm < RELAY_MIN_PACE_S || leg.paceSPerKm > RELAY_MAX_PACE_S) return { issue: "pace" };
    const seconds = Math.round(leg.distanceKm * leg.paceSPerKm);
    const from = start !== null ? clockWithSeconds(start, elapsed) : null;
    const to = start !== null ? clockWithSeconds(start, elapsed + seconds) : null;
    out.push({ ...leg, index: i + 1, seconds, startClock: from?.text ?? null, endClock: to?.text ?? null, endDayOffset: to?.dayOffset ?? 0 });
    elapsed += seconds;
    totalKm += leg.distanceKm;
  }
  return { legs: out, totalKm: Math.round(totalKm * 1000) / 1000, totalSeconds: elapsed, avgPaceSPerKm: elapsed / totalKm };
}

export const isRelayIssue = (r: RelayPlan | { issue: RelayIssue }): r is { issue: RelayIssue } => "issue" in r;

/** Podpis zmiany: „5 km · 5:30/km · 27:30”. */
export function relayLegLabel(leg: RelayLeg): string {
  return `${Number(leg.distanceKm.toFixed(2))} km · ${formatPace(leg.paceSPerKm)}/km · ${formatDuration(leg.seconds)}`;
}

// --- stan w adresie: `0900_5@330_2.5@300` (start HHMM lub puste, potem zmiany km@s/km) ------------------------------

export const RELAY_STATE_MAX_LENGTH = 400;

export function encodeRelayState(input: { startTime: string | null; legs: readonly RelayLegInput[] }): string {
  const start = input.startTime ? (parseClockTime(input.startTime)) : null;
  const head = start === null || start >= 1440 ? "" : `${String(Math.floor(start / 60)).padStart(2, "0")}${String(start % 60).padStart(2, "0")}`;
  return [head, ...input.legs.map((l) => `${Number(l.distanceKm.toFixed(3))}@${Math.round(l.paceSPerKm)}`)].join("_");
}

/** Odczyt; `null` dla obcego lub zmanipulowanego kodu (nigdy wyjątek). Zakresy sprawdza `relayPlan`. */
export function decodeRelayState(raw: string | null | undefined): { startTime: string | null; legs: RelayLegInput[] } | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > RELAY_STATE_MAX_LENGTH) return null;
  const [head, ...rest] = raw.split("_");
  if (head === undefined || !/^(\d{4})?$/.test(head) || rest.length === 0 || rest.length > RELAY_MAX_LEGS) return null;
  let startTime: string | null = null;
  if (head !== "") {
    const time = `${head.slice(0, 2)}:${head.slice(2)}`;
    const m = parseClockTime(time);
    if (m === null || m >= 1440) return null;
    startTime = time;
  }
  const legs: RelayLegInput[] = [];
  for (const part of rest) {
    const m = /^(\d{1,2}(?:\.\d{1,3})?)@(\d{2,4})$/.exec(part);
    if (!m) return null;
    legs.push({ distanceKm: Number(m[1]), paceSPerKm: Number(m[2]) });
  }
  return { startTime, legs };
}
