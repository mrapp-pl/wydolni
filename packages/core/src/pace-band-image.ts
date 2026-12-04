// Name of the downloadable pace-band image. Kept apart from `calculators.ts` so the embeddable widgets do not bundle it.
import { formatPace, paceFrom } from "./time";

const PACE_BAND_FILE_DISTANCE: Record<string, string> = { "5k": "5km", "10k": "10km", hm: "polmaraton", marathon: "maraton" };

/** File name of the downloadable pace-band image, e.g. `tempo-4-45-10km.png` (goal pace and distance; ASCII only). Null for bad input. */
export function paceBandImageName(distanceId: string, goalSeconds: number, distanceKm: number): string | null {
  const distance = PACE_BAND_FILE_DISTANCE[distanceId];
  const pace = paceFrom(goalSeconds, distanceKm);
  if (!distance || pace === null) return null;
  return `tempo-${formatPace(pace).replace(":", "-")}-${distance}.png`;
}
