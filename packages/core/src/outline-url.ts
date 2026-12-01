// Stan „Konspektu zajęć” w adresie URL (#1272): ?s=18:00&w=15&n=6&d=400&p=270&r=90&c=10
// (s = start, w = rozgrzewka [min], n = odcinki, d = dystans odcinka [m], p = tempo odcinka [s/km], r = przerwa [s], c = schłodzenie [min]).
// Parsowanie odporne: złe lub obce wartości zastępuje domyślna. Bez imion i danych osobowych. Bez UI i serwera.

import { outlineTimeline, OUTLINE_LIMITS, type OutlineBlock, type OutlineTimeline } from "./outline-timeline";
import { parseClockTime } from "./race-day";

export interface OutlineState {
  startTime: string;
  warmupMin: number;
  reps: number;
  distanceM: number;
  paceSPerKm: number;
  restS: number;
  cooldownMin: number;
}

export const DEFAULT_OUTLINE_STATE: OutlineState = {
  startTime: "18:00",
  warmupMin: 15,
  reps: 6,
  distanceM: 400,
  paceSPerKm: 270,
  restS: 90,
  cooldownMin: 10,
};

const intIn = (raw: string | null, r: { min: number; max: number }, fallback: number): number => {
  if (raw === null || !/^\d{1,5}$/.test(raw)) return fallback;
  const n = Number(raw);
  return n >= r.min && n <= r.max ? n : fallback;
};

export function parseOutlineState(params: { get(name: string): string | null }): OutlineState {
  const d = DEFAULT_OUTLINE_STATE;
  const s = params.get("s");
  const start = s !== null ? parseClockTime(s) : null;
  return {
    startTime: s !== null && start !== null && start < 1440 && /^\d{1,2}:\d{2}$/.test(s) ? s.padStart(5, "0") : d.startTime,
    warmupMin: intIn(params.get("w"), OUTLINE_LIMITS.minutes, d.warmupMin),
    reps: intIn(params.get("n"), OUTLINE_LIMITS.reps, d.reps),
    distanceM: intIn(params.get("d"), OUTLINE_LIMITS.distanceM, d.distanceM),
    paceSPerKm: intIn(params.get("p"), OUTLINE_LIMITS.paceSPerKm, d.paceSPerKm),
    restS: intIn(params.get("r"), OUTLINE_LIMITS.restS, d.restS),
    cooldownMin: intIn(params.get("c"), OUTLINE_LIMITS.minutes, d.cooldownMin),
  };
}

/** Zapis do adresu (zaczyna się od „?”). */
export function serializeOutlineState(x: OutlineState): string {
  return `?s=${x.startTime}&w=${x.warmupMin}&n=${x.reps}&d=${x.distanceM}&p=${Math.round(x.paceSPerKm)}&r=${Math.round(x.restS)}&c=${x.cooldownMin}`;
}

/** Trzy bloki: rozgrzewka, część główna, schłodzenie → oś czasu (null przy wartościach poza limitami). */
export function outlineFromState(x: OutlineState): OutlineTimeline | null {
  const blocks: OutlineBlock[] = [
    { kind: "warmup", minutes: x.warmupMin },
    { kind: "main", reps: x.reps, distanceM: x.distanceM, paceSPerKm: x.paceSPerKm, restS: x.restS },
    { kind: "cooldown", minutes: x.cooldownMin },
  ];
  return outlineTimeline(blocks, x.startTime);
}
