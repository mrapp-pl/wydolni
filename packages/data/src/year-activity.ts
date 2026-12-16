// Maps a journal row to the input of `yearReview` (@wydolni/core/year-review). Shared by web and phone so both count the same way.

import type { YearActivity } from "@wydolni/core/year-review";
import type { ActivityRow } from "./activities";
import { RUN_SPORTS } from "./nutrition-day";

export function toYearActivity(a: ActivityRow): YearActivity {
  return {
    date: a.local_date,
    run: RUN_SPORTS.has(a.sport),
    distanceKm: (a.distance_m ?? 0) / 1000,
    durationS: a.duration_s ?? 0,
    elevationGainM: a.elevation_gain_m ?? null,
    source: a.source,
    id: a.id,
  };
}
