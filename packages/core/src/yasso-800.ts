// Yasso 800: popularna reguła kciuka — średni czas jednego powtórzenia 800 m w formacie m:ss
// to (po zamianie na g:mm) przybliżony wynik maratonu. Czysta arytmetyka na liczbie podanej przez użytkownika;
// to szacunek z folkloru biegowego, nie prognoza ani zalecenie treningowe.

export const YASSO_800_RANGE = { min: 150, max: 480 } as const; // 2:30–8:00 na 800 m

export interface Yasso800Result {
  /** szacowany czas maratonu [s] = czas 800 m [s] × 60 */
  marathonSeconds: number;
  /** tempo powtórzenia [s/km] */
  repeatPaceSPerKm: number;
  /** umowna przerwa: trucht 400 m w takim samym czasie jak powtórzenie [s] */
  recoverySeconds: number;
}

/** null poza zakresem 2:30–8:00 albo dla wartości niecałkowitych/nieskończonych. */
export function yasso800(repeatSeconds: number): Yasso800Result | null {
  if (!Number.isFinite(repeatSeconds) || !Number.isInteger(repeatSeconds)) return null;
  if (repeatSeconds < YASSO_800_RANGE.min || repeatSeconds > YASSO_800_RANGE.max) return null;
  return {
    marathonSeconds: repeatSeconds * 60,
    repeatPaceSPerKm: Math.round(repeatSeconds / 0.8),
    recoverySeconds: repeatSeconds,
  };
}
