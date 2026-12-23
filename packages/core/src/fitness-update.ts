// Propozycja aktualizacji T10K z najlepszych wysiłków (Forma 2/3). Czysta funkcja: niczego nie zapisuje
// i nie zmienia profilu — zwraca tylko propozycję z uzasadnieniem po polsku albo null („brak sugestii”).
// Wejście: wysiłki z aktywności BEZ `source = 'strava'` (filtr po stronie wywołującego).
// Do T10K używamy t10kFromResult (5 km, 10 km, 30 min); okno 20 min nie ma przelicznika i jest pomijane.

import { dayDotMonth, formatKm } from "./activity-format";
import type { ActivitySample } from "./activity-model";
import { bestEffortResult, bestEfforts, type BestEffort } from "./best-efforts";
import { t10kFromResult } from "./paces";
import { mean } from "./stats";
import { formatDuration, formatPace } from "./time";

/** Poprawa liczy się od 2% tempa; pogorszenie dopiero od 4% (jeden wolny bieg nie znaczy spadku formy). */
export const IMPROVE_THRESHOLD = 0.02;
export const DECLINE_THRESHOLD = 0.04;

export interface DatedEffort {
  effort: BestEffort;
  /** dzień aktywności, `YYYY-MM-DD` (lokalny) */
  date: string;
  /**
   * The runner went all out in this window (`allOutEffort`). Only such an effort can say that the form dropped:
   * a slow easy run or an interval session says nothing about it.
   */
  allOut?: boolean;
}

/** Sports whose efforts say something about the 10 km running pace: never a ride, a walk or a hike. */
const FORM_SPORTS: ReadonlySet<string> = new Set(["run", "trail_run", "treadmill"]);

/** Rated effort (RPE 1–10) from which a run counts as all out. */
export const ALL_OUT_RPE = 9;
/** Without a threshold heart rate: this share of HRmax held through the window. */
export const ALL_OUT_HRMAX_SHARE = 0.9;

export interface AllOutInput {
  /** effort rating of the whole activity, null = not rated */
  rpe: number | null;
  /** average heart rate inside the window, null = no heart rate */
  avgHr: number | null;
  lthr: number | null;
  hrMax: number | null;
}

/** All out = rated 9–10, or a heart rate at least at threshold (or 90% of HRmax) on average through the window. */
export function allOutEffort({ rpe, avgHr, lthr, hrMax }: AllOutInput): boolean {
  if (rpe !== null && rpe >= ALL_OUT_RPE) return true;
  if (avgHr === null) return false;
  if (lthr !== null && lthr > 0) return avgHr >= lthr;
  return hrMax !== null && hrMax > 0 && avgHr >= hrMax * ALL_OUT_HRMAX_SHARE;
}

/** Best windows of one activity, ready for `suggestFitnessUpdate`; empty for rides, walks and other sports. */
export function fitnessEfforts(input: {
  sport: string;
  date: string;
  samples: readonly ActivitySample[];
  rpe: number | null;
  lthr: number | null;
  hrMax: number | null;
}): DatedEffort[] {
  if (!FORM_SPORTS.has(input.sport)) return [];
  return bestEfforts(input.samples).map((effort) => {
    const from = effort.startS;
    const hr = input.samples.flatMap((s) => (s.hr && s.t >= from && s.t <= from + effort.durationS ? [s.hr] : []));
    return { effort, date: input.date, allOut: allOutEffort({ rpe: input.rpe, avgHr: hr.length ? mean(hr) : null, lthr: input.lthr, hrMax: input.hrMax }) };
  });
}

export interface FitnessUpdateSuggestion {
  direction: "faster" | "slower";
  currentT10kSPerKm: number;
  suggestedT10kSPerKm: number;
  /** (propozycja − obecne) / obecne; ujemne = szybciej */
  changeFraction: number;
  basis: DatedEffort;
  reason: string;
}

function t10kFromEffort(e: BestEffort): number | null {
  switch (e.key) {
    case "5k":
      return t10kFromResult({ kind: "5k", timeSeconds: e.durationS });
    case "10k":
      return t10kFromResult({ kind: "10k", timeSeconds: e.durationS });
    case "30min":
      return t10kFromResult({ kind: "test30", distanceKm: e.distanceM / 1000 });
    case "20min":
      return null;
  }
}

const EFFORT_LABEL: Record<BestEffort["key"], string> = {
  "5k": "najlepsze 5 km",
  "10k": "najlepsze 10 km",
  "20min": "najlepsze 20 min",
  "30min": "najlepsze 30 min",
};

export function suggestFitnessUpdate(
  efforts: readonly DatedEffort[],
  profile: { t10kSPerKm: number },
): FitnessUpdateSuggestion | null {
  const current = profile.t10kSPerKm;
  if (!Number.isFinite(current) || current <= 0) return null;

  let best: { item: DatedEffort; t10k: number } | null = null;
  for (const item of efforts) {
    if (item.effort.confidence !== "high") continue;
    const t10k = t10kFromEffort(item.effort);
    if (t10k === null || !Number.isFinite(t10k) || t10k <= 0) continue;
    if (best === null || t10k < best.t10k) best = { item, t10k };
  }
  if (best === null) return null;

  const change = (best.t10k - current) / current;
  const direction = change < 0 ? "faster" : "slower";
  if (direction === "faster" ? -change < IMPROVE_THRESHOLD : change < DECLINE_THRESHOLD) return null;

  if (direction === "slower" && best.item.allOut !== true) return null;

  const result = bestEffortResult(best.item.effort);
  const label = EFFORT_LABEL[best.item.effort.key];
  const reason =
    `Twoje ${label} z ${dayDotMonth(best.item.date)} (${result.kind === "time" ? formatDuration(result.seconds) : `${formatKm(result.meters)} km`}) ` +
    `sugeruje T10K ${formatPace(best.t10k)}/km, obecnie ${formatPace(current)}/km.`;
  return {
    direction,
    currentT10kSPerKm: current,
    suggestedT10kSPerKm: best.t10k,
    changeFraction: change,
    basis: best.item,
    reason,
  };
}
