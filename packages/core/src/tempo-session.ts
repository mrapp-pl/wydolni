// Sesja biegu tempowego i progresywnego: czas części głównej dzielimy na równe odcinki, a tempo każdego
// kolejnego odcinka jest o stały krok szybsze. Czysta arytmetyka na liczbach podanych przez użytkownika,
// bez zaleceń treningowych (tempo, długość i krok wybiera biegacz).

export const TEMPO_SESSION_RANGE = {
  mainMinutes: { min: 5, max: 180 },
  paceSPerKm: { min: 120, max: 1200 },
  segments: { min: 2, max: 10 },
  stepSPerKm: { min: 1, max: 60 },
  warmupMinutes: { min: 0, max: 90 },
} as const;

export type TempoSessionMode = "tempo" | "progressive";

export interface TempoSessionInput {
  mode: TempoSessionMode;
  /** czas części głównej [min] */
  mainMinutes: number;
  /** tempo bieżące (tempo) albo tempo pierwszego odcinka (progresywny) [s/km] */
  paceSPerKm: number;
  /** liczba odcinków progresywnych 2–10; ignorowana w trybie tempo */
  segments?: number;
  /** o ile s/km szybszy jest każdy kolejny odcinek; ignorowane w trybie tempo */
  stepSPerKm?: number;
  /** rozgrzewka [min], 0 = brak */
  warmupMinutes?: number;
  /** schłodzenie [min], 0 = brak */
  cooldownMinutes?: number;
}

export interface TempoSegment {
  paceSPerKm: number;
  seconds: number;
  km: number;
}

export interface TempoSessionResult {
  segments: TempoSegment[];
  mainSeconds: number;
  mainKm: number;
  /** średnie tempo części głównej [s/km] */
  averagePaceSPerKm: number;
  warmupSeconds: number;
  cooldownSeconds: number;
  /** rozgrzewka + część główna + schłodzenie [s] */
  totalSeconds: number;
}

function inRange(n: number | undefined, r: { min: number; max: number }, integer = false): n is number {
  return n !== undefined && Number.isFinite(n) && n >= r.min && n <= r.max && (!integer || Number.isInteger(n));
}

/** null poza zakresem lub gdy tempo ostatniego odcinka spadłoby poniżej 2:00/km. */
export function tempoSession(input: TempoSessionInput): TempoSessionResult | null {
  const R = TEMPO_SESSION_RANGE;
  const { mode, mainMinutes, paceSPerKm } = input;
  const warmup = input.warmupMinutes ?? 0;
  const cooldown = input.cooldownMinutes ?? 0;
  if (!inRange(mainMinutes, R.mainMinutes) || !inRange(paceSPerKm, R.paceSPerKm)) return null;
  if (!inRange(warmup, R.warmupMinutes) || !inRange(cooldown, R.warmupMinutes)) return null;

  let count = 1;
  let step = 0;
  if (mode === "progressive") {
    if (!inRange(input.segments, R.segments, true) || !inRange(input.stepSPerKm, R.stepSPerKm)) return null;
    count = input.segments;
    step = input.stepSPerKm;
  }
  if (paceSPerKm - (count - 1) * step < R.paceSPerKm.min) return null;

  const mainSeconds = Math.round(mainMinutes * 60);
  const each = Math.floor(mainSeconds / count);
  const segments: TempoSegment[] = [];
  for (let i = 0; i < count; i++) {
    const seconds = i === count - 1 ? mainSeconds - each * (count - 1) : each;
    const pace = paceSPerKm - i * step;
    segments.push({ paceSPerKm: pace, seconds, km: seconds / pace });
  }
  const mainKm = segments.reduce((sum, s) => sum + s.km, 0);
  const warmupSeconds = Math.round(warmup * 60);
  const cooldownSeconds = Math.round(cooldown * 60);
  return {
    segments,
    mainSeconds,
    mainKm,
    averagePaceSPerKm: mainSeconds / mainKm,
    warmupSeconds,
    cooldownSeconds,
    totalSeconds: warmupSeconds + mainSeconds + cooldownSeconds,
  };
}
