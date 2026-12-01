// Tempo z postojami: ile trzeba biec „w ruchu”, żeby mimo postojów (punkty odżywiania, światła, wiązanie buta)
// zmieścić się w czasie celu. Czysta arytmetyka: czas w ruchu = cel − suma postojów.

export const STOPS_RANGE = {
  distanceKm: { min: 0.1, max: 1000 },
  stops: { min: 0, max: 200 },
  stopS: { min: 0, max: 1800 },
} as const;

export interface StopsPaceInput {
  distanceKm: number;
  goalSeconds: number;
  /** liczba postojów (całkowita) */
  stops: number;
  /** średnia długość jednego postoju [s] */
  stopSeconds: number;
}

export interface StopsPaceResult {
  /** suma postojów [s] */
  totalStopSeconds: number;
  /** tempo „w ruchu” potrzebne do celu [s/km] (niezaokrąglone; wyświetlaj przez formatPace) */
  movingPaceSPerKm: number;
  /** tempo celu bez postojów (cel ÷ dystans) [s/km] */
  goalPaceSPerKm: number;
  /** o ile s/km trzeba biec szybciej niż tempo celu, zaokrąglone do 0,1 */
  extraSecondsPerKm: number;
}

/** null dla dystansu/liczby/długości postojów poza zakresem, nieskończonych albo gdy postoje zjadają cały czas celu. */
export function stopsPace(input: StopsPaceInput): StopsPaceResult | null {
  const { distanceKm, goalSeconds, stops, stopSeconds } = input;
  if (!Number.isFinite(distanceKm) || distanceKm < STOPS_RANGE.distanceKm.min || distanceKm > STOPS_RANGE.distanceKm.max) return null;
  if (!Number.isFinite(goalSeconds) || goalSeconds <= 0) return null;
  if (!Number.isInteger(stops) || stops < STOPS_RANGE.stops.min || stops > STOPS_RANGE.stops.max) return null;
  if (!Number.isFinite(stopSeconds) || stopSeconds < STOPS_RANGE.stopS.min || stopSeconds > STOPS_RANGE.stopS.max) return null;
  const totalStopSeconds = stops * stopSeconds;
  if (totalStopSeconds >= goalSeconds) return null;
  const moving = (goalSeconds - totalStopSeconds) / distanceKm;
  const goalPace = goalSeconds / distanceKm;
  return {
    totalStopSeconds,
    movingPaceSPerKm: moving,
    goalPaceSPerKm: goalPace,
    extraSecondsPerKm: Math.round((goalPace - moving) * 10) / 10,
  };
}
