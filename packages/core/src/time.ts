// Czas i tempo. Wszystko w sekundach; formatowanie zaokrągla do pełnych sekund
// przed rozbiciem na minuty, żeby nigdy nie powstało „4:60”.

/** Upper bound accepted by parseDuration (100 h). */
export const MAX_DURATION_S = 100 * 3600;

/** "h:mm:ss" | "mm:ss" | "ss" → sekundy; null dla niepoprawnego wejścia. */
export function parseDuration(input: string): number | null {
  const parts = input.trim().split(":");
  if (parts.length === 0 || parts.length > 3) return null;
  if (!parts.every((p) => /^\d+(\.\d+)?$/.test(p))) return null;
  const numbers = parts.map(Number);
  // Everything after the leading part is minutes/seconds: "1:90:00" or "1:75" is an error, not 2:30:00.
  if (numbers.slice(1).some((n) => n >= 60)) return null;
  const total = numbers.reduce((sum, part) => sum * 60 + part, 0);
  return Number.isFinite(total) && total <= MAX_DURATION_S ? total : null;
}

/** sekundy → "m:ss" albo "h:mm:ss". */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "--:--";
  const rounded = Math.round(totalSeconds);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** sekundy → "2 min" / "1 min 30 s"; zaokrągla do pełnych sekund przed rozbiciem (nigdy "1 min 60 s"). Niepoprawne wejście → "--". */
export function formatDurationWords(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) return "--";
  const total = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}

/** Różnica czasu ze znakiem: "+0:45" / "−1:10". Najpierw zaokrągla; po zaokrągleniu do zera bez znaku ("0:00"); NaN → "--:--". */
export function formatSignedDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return "--:--";
  const rounded = Math.round(seconds);
  if (rounded === 0) return formatDuration(0);
  return `${rounded < 0 ? "−" : "+"}${formatDuration(Math.abs(rounded))}`;
}

/** tempo w s/km → "m:ss". */
export function formatPace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return "--:--";
  return formatDuration(secondsPerKm);
}

/** tempo w s/km z czasu i dystansu. */
export function paceFrom(totalSeconds: number, distanceKm: number): number | null {
  if (!(distanceKm > 0) || !(totalSeconds > 0)) return null;
  return totalSeconds / distanceKm;
}

/**
 * Czas „na oko” do planowania dnia: zaokrąglony do `stepMin` minut i rozbity na godziny i minuty
 * (nigdy „60 min” — to już 1 h). Zwraca null dla niepoprawnego wejścia.
 */
export function approxDuration(totalSeconds: number, stepMin = 5): { hours: number; minutes: number } | null {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0 || !(stepMin > 0)) return null;
  const total = Math.max(stepMin, Math.round(totalSeconds / 60 / stepMin) * stepMin);
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** Minutes → "45 min", "1 h", "4 h 10 min" with non-breaking spaces (rounded to whole minutes first, never "60 min"). Invalid or negative → "--". */
export function formatHoursMinutes(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return "--";
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  // non-breaking spaces keep each value on one line ("1 h 50 min" never splits after "50")
  if (h === 0) return `${m}\u00a0min`;
  return m === 0 ? `${h}\u00a0h` : `${h}\u00a0h\u00a0${m}\u00a0min`;
}
