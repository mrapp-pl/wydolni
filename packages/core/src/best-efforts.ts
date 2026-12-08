// Najlepsze wysiłki z surowego strumienia: najszybsze okna 5 km / 10 km (czas) oraz 20 min / 30 min (dystans).
// Okno przesuwne po próbkach, z filtrem jakości: okno z pauzą (luka w próbkach, postój > 5% czasu okna) albo
// skokiem GPS (prędkość odcinka > 12 m/s) jest pomijane. Wejście: aktywności BEZ wierszy `source = 'strava'` —
// filtr po stronie wywołującego (dane ze Stravy nie wchodzą do żadnej analizy własnej).

import { MAX_SAMPLE_GAP_S, prepareSamples, type ActivitySample } from "./activity-model";

export type BestEffortKey = "5k" | "10k" | "20min" | "30min";

export const BEST_EFFORT_TARGETS: Readonly<Record<BestEffortKey, { distanceM?: number; durationS?: number }>> = {
  "5k": { distanceM: 5000 },
  "10k": { distanceM: 10000 },
  "20min": { durationS: 20 * 60 },
  "30min": { durationS: 30 * 60 },
};

/** Pewność wyniku: wysoka = płaska trasa z wysokością; średnia = brak profilu wysokości; niska = średnie nachylenie okna > 3%. */
export type EffortConfidence = "high" | "medium" | "low";

export interface BestEffort {
  key: BestEffortKey;
  distanceM: number;
  durationS: number;
  paceSPerKm: number;
  /** początek okna, s od startu aktywności */
  startS: number;
  confidence: EffortConfidence;
}

/** What the result column shows: the time for distance windows (5 km, 10 km), the distance for time windows (20/30 min). */
export type BestEffortResult = { kind: "time"; seconds: number } | { kind: "distance"; meters: number };

export function bestEffortResult(e: Pick<BestEffort, "key" | "distanceM" | "durationS">): BestEffortResult {
  return e.key === "5k" || e.key === "10k" ? { kind: "time", seconds: e.durationS } : { kind: "distance", meters: e.distanceM };
}

export const MAX_GPS_SPEED_MS = 12;
export const MAX_STOPPED_FRACTION = 0.05;
export const STEEP_GRADE = 0.03;

export function bestEfforts(samples: readonly ActivitySample[]): BestEffort[] {
  const p = prepareSamples(samples);
  if (p.length < 2) return [];
  const n = p.length;
  // Sumy prefiksowe po odcinkach (odcinek k: p[k-1] → p[k]).
  const stopped = new Array<number>(n).fill(0);
  const bad = new Array<number>(n).fill(0);
  for (let k = 1; k < n; k++) {
    const seg = p[k]!;
    const prev = p[k - 1]!;
    const speed = (seg.d - prev.d) / seg.dt;
    const isBad = seg.dt > MAX_SAMPLE_GAP_S || speed > MAX_GPS_SPEED_MS;
    stopped[k] = stopped[k - 1]! + (seg.moving ? 0 : seg.dt);
    bad[k] = bad[k - 1]! + (isBad ? 1 : 0);
  }

  const results: BestEffort[] = [];
  for (const key of Object.keys(BEST_EFFORT_TARGETS) as BestEffortKey[]) {
    const target = BEST_EFFORT_TARGETS[key];
    let best: BestEffort | null = null;
    let j = 1;
    for (let i = 0; i < n - 1; i++) {
      const a = p[i]!;
      if (j <= i) j = i + 1;
      const reached = (idx: number) =>
        target.distanceM !== undefined ? p[idx]!.d - a.d >= target.distanceM : p[idx]!.t - a.t >= target.durationS!;
      while (j < n && !reached(j)) j++;
      if (j >= n) break;
      const b = p[j]!;
      const prev = p[j - 1]!;
      // Interpolacja końca okna w ostatnim odcinku.
      let endT = b.t;
      let endD = b.d;
      if (target.distanceM !== undefined) {
        const f = b.d > prev.d ? (a.d + target.distanceM - prev.d) / (b.d - prev.d) : 1;
        endT = prev.t + (b.t - prev.t) * f;
        endD = a.d + target.distanceM;
      } else {
        const f = (a.t + target.durationS! - prev.t) / (b.t - prev.t);
        endT = a.t + target.durationS!;
        endD = prev.d + (b.d - prev.d) * f;
      }
      const durationS = endT - a.t;
      const distanceM = endD - a.d;
      if (!(durationS > 0) || !(distanceM > 0)) continue;
      if (bad[j]! - bad[i]! > 0) continue;
      if (stopped[j]! - stopped[i]! > durationS * MAX_STOPPED_FRACTION) continue;
      const better =
        best === null ||
        (target.distanceM !== undefined ? durationS < best.durationS : distanceM > best.distanceM);
      if (!better) continue;
      const eleA = a.ele;
      const eleB = b.ele;
      const confidence: EffortConfidence =
        eleA === undefined || eleB === undefined
          ? "medium"
          : Math.abs(eleB - eleA) / distanceM > STEEP_GRADE
            ? "low"
            : "high";
      best = { key, distanceM, durationS, paceSPerKm: durationS / (distanceM / 1000), startS: a.t, confidence };
    }
    if (best) results.push(best);
  }
  return results;
}
