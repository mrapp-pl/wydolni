// "Forma" on Trends: how do the easy runs of the last 8 weeks compare with each other? One model for web and phone from
// the runs of the journal — pace against heart rate (#2147) and cadence (#2166). Measured past values only: no race
// times and no forecasts.
import { addDays } from "./calendar";
import { type CadenceTrend, cadenceTrend } from "./cadence-trend";
import { getUnit } from "./catalog";
import { EF_TREND, easyRunOf, type EfficiencyTrend, efficiencyTrend } from "./efficiency-factor";
import { hrBands, type HrZoneSet } from "./zones";

export interface FormRun {
  date: string;
  distanceKm: number;
  durationS: number;
  source?: string | null;
  sport?: string | null;
  rpe?: number | null;
  unitCode?: string | null;
  avgHr?: number | null;
  avgCadence?: number | null;
}

export interface RunnerForm {
  efficiency: EfficiencyTrend | null;
  cadence: CadenceTrend | null;
  /**
   * What to tell the user about the missing part: `zones` = runs have heart rate, but without zones in the profile we
   * cannot tell which were easy; `runs` = there are runs with heart rate, too few to compare. Null = nothing to add.
   */
  hint: "zones" | "runs" | null;
}

/** Null when there is nothing to show or explain: no own run with heart rate or cadence in the block (Strava never counts). */
export function runnerForm(runs: readonly FormRun[], today: string, zones: HrZoneSet | null | undefined): RunnerForm | null {
  const easyMaxHr = hrBands(zones)?.find((b) => b.code === "easy")?.max ?? null;
  const own = runs
    .filter((r) => r.source !== "strava" && r.date <= today && r.date > addDays(today, -7 * EF_TREND.weeks))
    .map((r) => ({
      unitCategory: getUnit((r.unitCode ?? "").toUpperCase())?.category ?? null,
      rpe: r.rpe ?? null,
      avgHeartRateBpm: r.avgHr ?? null,
      date: r.date,
      distanceM: r.distanceKm * 1000,
      durationS: r.durationS,
      sport: r.sport ?? null,
      cadenceSpm: r.avgCadence ?? null,
    }));
  const efficiency = efficiencyTrend(own, today, easyMaxHr);
  const cadence = cadenceTrend(own, today, easyMaxHr);
  const withHr = own.filter((r) => r.avgHeartRateBpm !== null);
  const unclear = withHr.filter((r) => easyRunOf(r, easyMaxHr) === null);
  const hint = efficiency ? null : easyMaxHr === null && unclear.length >= EF_TREND.minWeeks ? "zones" : !cadence && withHr.length > 0 ? "runs" : null;
  return efficiency || cadence || hint ? { efficiency, cadence, hint } : null;
}
