// Planer małego wydarzenia biegowego: ile punktów porządkowych, punktów z wodą i kubków oraz kiedy zamknąć trasę.
// Same liczby (bez zaleceń żywieniowych ani zdrowotnych); parametry orientacyjne podaje organizator. Import: `@wydolni/core/event-plan`.

/** Domyślne wartości orientacyjne; organizator zmienia je w narzędziu. */
export const EVENT_DEFAULT_MARSHAL_SPACING_KM = 1;
export const EVENT_DEFAULT_AID_SPACING_KM = 5;
export const EVENT_DEFAULT_CUPS_PER_PASS = 2;
/** Zapas kubków ponad wyliczenie (ułamek). */
export const EVENT_CUP_RESERVE = 0.1;

export type EventPlanInput = {
  readonly participants: number;
  readonly distanceKm: number;
  /** Liczba pętli (≥ 1); dystans jest łączny. */
  readonly loops: number;
  /** Tempo najwolniejszego uczestnika w s/km. */
  readonly slowestPaceSecPerKm: number;
  readonly marshalSpacingKm?: number;
  readonly aidSpacingKm?: number;
  readonly cupsPerPass?: number;
};

export type EventPlan = {
  /** Długość jednej pętli w km (2 miejsca). */
  readonly loopKm: number;
  /** Punkty porządkowe: co `marshalSpacingKm` na jednej pętli plus start i meta. */
  readonly marshalPoints: number;
  /** Ile razy uczestnik mija punkt z wodą (bez mety). */
  readonly aidPassesPerRunner: number;
  /** Ile fizycznych punktów z wodą trzeba ustawić na trasie (pętle dzielą punkty). */
  readonly aidStations: number;
  /** Kubki razem z zapasem, zaokrąglone w górę. */
  readonly cups: number;
  /** Czas od strzału startowego do zamknięcia trasy, w pełnych sekundach (najwolniejsze tempo × dystans). */
  readonly closingSeconds: number;
};

const positive = (n: number): boolean => Number.isFinite(n) && n > 0;

/**
 * Plan wydarzenia z liczb organizatora. Nieprawidłowe dane (uczestnicy lub pętle nie całkowite ≥ 1, dystans, tempo
 * lub odstępy ≤ 0 albo nieskończone, kubki ujemne) → null.
 */
export function eventPlan(input: EventPlanInput): EventPlan | null {
  const { participants, distanceKm, loops, slowestPaceSecPerKm } = input;
  const marshalSpacingKm = input.marshalSpacingKm ?? EVENT_DEFAULT_MARSHAL_SPACING_KM;
  const aidSpacingKm = input.aidSpacingKm ?? EVENT_DEFAULT_AID_SPACING_KM;
  const cupsPerPass = input.cupsPerPass ?? EVENT_DEFAULT_CUPS_PER_PASS;
  if (!Number.isInteger(participants) || participants < 1) return null;
  if (!Number.isInteger(loops) || loops < 1) return null;
  if (![distanceKm, slowestPaceSecPerKm, marshalSpacingKm, aidSpacingKm].every(positive)) return null;
  if (!Number.isFinite(cupsPerPass) || cupsPerPass < 0) return null;

  const loopKm = distanceKm / loops;
  const aidPassesPerRunner = Math.floor(distanceKm / aidSpacingKm);
  const aidStations = aidPassesPerRunner === 0 ? 0 : Math.min(aidPassesPerRunner, Math.ceil(loopKm / aidSpacingKm));
  return {
    loopKm: Math.round(loopKm * 100) / 100,
    marshalPoints: Math.ceil(loopKm / marshalSpacingKm) + 2,
    aidPassesPerRunner,
    aidStations,
    cups: Math.max(0, Math.ceil(participants * aidPassesPerRunner * cupsPerPass * (1 + EVENT_CUP_RESERVE) - 1e-9)),
    closingSeconds: Math.round(slowestPaceSecPerKm * distanceKm),
  };
}
