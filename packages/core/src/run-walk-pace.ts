// Średnie tempo marszobiegu: tempo biegu + tempo marszu + długości odcinków → tempo uśrednione i czas na typowych
// dystansach. Czysta arytmetyka (dystans = czas ÷ tempo), bez modelu fizjologicznego. Nic o zdrowiu ani obciążeniu.

export const RUN_WALK_PACE_RANGE = {
  paceSPerKm: { min: 120, max: 1800 },
  segmentS: { min: 5, max: 3600 },
} as const;

export interface RunWalkPaceInput {
  /** tempo biegu [s/km] */
  runPaceSPerKm: number;
  /** tempo marszu [s/km] */
  walkPaceSPerKm: number;
  /** długość odcinka biegu [s] */
  runS: number;
  /** długość odcinka marszu [s] */
  walkS: number;
}

export interface RunWalkPaceResult {
  /** średnie tempo całego cyklu [s/km] (niezaokrąglone; wyświetlaj przez formatPace) */
  averagePaceSPerKm: number;
  /** średnia prędkość [km/h], zaokrąglona do 0,1 */
  speedKmh: number;
  /** dystans jednego pełnego cyklu bieg + marsz [m], zaokrąglony do 1 m */
  cycleM: number;
  /** udział czasu spędzonego na biegu w % (0–100), zaokrąglony do 1 */
  runSharePct: number;
}

const inRange = (v: number, r: { min: number; max: number }) => Number.isFinite(v) && v >= r.min && v <= r.max;

function valid(i: RunWalkPaceInput): boolean {
  return (
    inRange(i.runPaceSPerKm, RUN_WALK_PACE_RANGE.paceSPerKm) &&
    inRange(i.walkPaceSPerKm, RUN_WALK_PACE_RANGE.paceSPerKm) &&
    inRange(i.runS, RUN_WALK_PACE_RANGE.segmentS) &&
    inRange(i.walkS, RUN_WALK_PACE_RANGE.segmentS)
  );
}

/** Średnie tempo marszobiegu; null poza zakresem (tempo 120–1800 s/km, odcinki 5–3600 s) albo NaN. */
export function runWalkPace(input: RunWalkPaceInput): RunWalkPaceResult | null {
  if (!valid(input)) return null;
  const runM = (input.runS * 1000) / input.runPaceSPerKm;
  const walkM = (input.walkS * 1000) / input.walkPaceSPerKm;
  const cycleS = input.runS + input.walkS;
  const avg = (cycleS * 1000) / (runM + walkM);
  return {
    averagePaceSPerKm: avg,
    speedKmh: Math.round((3600 / avg) * 10) / 10,
    cycleM: Math.round(runM + walkM),
    runSharePct: Math.round((input.runS / cycleS) * 100),
  };
}

/** Czas [s] na dystans `distanceKm` w marszobiegu: pełne cykle + ostatni, niepełny (bieg najpierw, potem marsz).
 *  null dla wejścia poza zakresem albo dystansu ≤ 0. Pierwszy odcinek to zawsze bieg. */
export function runWalkTime(input: RunWalkPaceInput, distanceKm: number): number | null {
  if (!valid(input) || !Number.isFinite(distanceKm) || distanceKm <= 0) return null;
  const runM = (input.runS * 1000) / input.runPaceSPerKm;
  const walkM = (input.walkS * 1000) / input.walkPaceSPerKm;
  const cycleM = runM + walkM;
  const cycleS = input.runS + input.walkS;
  const totalM = distanceKm * 1000;
  const full = Math.floor(totalM / cycleM);
  let rest = totalM - full * cycleM;
  let time = full * cycleS;
  if (rest <= 0) return time;
  if (rest <= runM) return time + (rest * input.runPaceSPerKm) / 1000;
  time += input.runS;
  rest -= runM;
  return time + (rest * input.walkPaceSPerKm) / 1000;
}

/** Typowe dystanse do tabeli wyników (km). */
export const RUN_WALK_DISTANCES_KM = [5, 10, 21.0975, 42.195] as const;
