// Volume vs usual: compares the last 7 days of running (distance and time) with the median of the previous
// 7-day windows (up to 4). States a fact ("18% more km than usual"), never a recommendation or an injury claim.
// Thin history -> only the windows that reach the first logged run (>= 2 needed), otherwise null.

import { addDays } from "./calendar";

export const VOLUME_VS_USUAL = {
  /** previous 7-day windows used for the median */
  maxWindows: 4,
  /** previous windows needed to say anything */
  minWindows: 2,
  /** within this fraction of the median the week is "typical" */
  typicalBand: 0.1,
  /** a usual week below this (km) makes percentages misleading -> null */
  minUsualKm: 5,
} as const;

export type VolumeLabel = "lighter" | "typical" | "heavier";

export interface RunDay {
  /** local date YYYY-MM-DD */
  date: string;
  distanceKm: number;
  durationS: number;
}

export interface VolumeVsUsual {
  label: VolumeLabel;
  km: number;
  usualKm: number;
  /** absolute rounded percentage difference of distance vs the median (0 for typical) */
  pct: number;
  /** same for time; null when the median time is zero */
  timePct: number | null;
  /** how many previous windows the median rests on */
  windows: number;
}

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

function labelFor(change: number): VolumeLabel {
  if (change > VOLUME_VS_USUAL.typicalBand) return "heavier";
  if (change < -VOLUME_VS_USUAL.typicalBand) return "lighter";
  return "typical";
}

/** Last 7 days ending `today` vs the median of the previous windows that end on or after the first logged run. */
export function volumeVsUsual(days: readonly RunDay[], today: string): VolumeVsUsual | null {
  const R = VOLUME_VS_USUAL;
  const valid = days.filter((d) => d.date <= today && Number.isFinite(d.distanceKm) && d.distanceKm >= 0);
  if (valid.length === 0) return null;
  const first = valid.reduce((m, d) => (d.date < m ? d.date : m), valid[0]!.date);
  const sum = (from: string, to: string) => {
    let km = 0;
    let s = 0;
    for (const d of valid) {
      if (d.date >= from && d.date <= to) {
        km += d.distanceKm;
        s += Number.isFinite(d.durationS) ? d.durationS : 0;
      }
    }
    return { km, s };
  };
  const prevKm: number[] = [];
  const prevS: number[] = [];
  for (let i = 1; i <= R.maxWindows; i++) {
    const end = addDays(today, -7 * i);
    const start = addDays(end, -6);
    if (end < first) break; // window ends before any logged run
    const w = sum(start, end);
    prevKm.push(w.km);
    prevS.push(w.s);
  }
  if (prevKm.length < R.minWindows) return null;
  const usualKm = median(prevKm);
  if (usualKm < R.minUsualKm) return null;
  const now = sum(addDays(today, -6), today);
  const change = (now.km - usualKm) / usualKm;
  const label = labelFor(change);
  const usualS = median(prevS);
  const timePct = usualS > 0 ? Math.round(Math.abs((now.s - usualS) / usualS) * 100) : null;
  return {
    label,
    km: Math.round(now.km * 10) / 10,
    usualKm: Math.round(usualKm * 10) / 10,
    pct: label === "typical" ? 0 : Math.round(Math.abs(change) * 100),
    timePct,
    windows: prevKm.length,
  };
}
