// Start z handicapem (#1268): dwoje biegaczy o różnych tempach chce dobiec do mety razem albo spotkać się na trasie.
// Wejście: wyłącznie tempa (s/km) i dystans (km) — żadnych imion ani danych zdrowotnych. Liczy kod, tekst strony tylko wyświetla.

import { round1 } from "./round";

export interface HandicapStartResult {
  /** „a” — wolniejsza jest osoba A, więc to B czeka ze startem; „b” — odwrotnie; „none” — tempa równe */
  fasterRunner: "a" | "b" | "none";
  /** o ile sekund później startuje szybsza osoba, żeby obie dobiegły razem (zaokrąglone do pełnych sekund) */
  delaySeconds: number;
  /** czas wolniejszej osoby na dystansie [s] (zaokrąglony) — tyle samo trwa bieg do wspólnej mety */
  finishSeconds: number;
}

const validPace = (p: number) => Number.isFinite(p) && p > 0;
const validDistance = (d: number) => Number.isFinite(d) && d > 0;

/** Różnica czasu startu: obie osoby kończą w tej samej chwili. null dla tempa ≤ 0 lub dystansu ≤ 0. */
export function handicapStart(paceA: number, paceB: number, distanceKm: number): HandicapStartResult | null {
  if (!validPace(paceA) || !validPace(paceB) || !validDistance(distanceKm)) return null;
  const slower = Math.max(paceA, paceB);
  const faster = Math.min(paceA, paceB);
  const delay = Math.round(distanceKm * (slower - faster));
  return {
    fasterRunner: paceA === paceB ? "none" : paceA < paceB ? "a" : "b",
    delaySeconds: delay,
    finishSeconds: Math.round(distanceKm * slower),
  };
}

export interface MeetingPointResult {
  /** odległość punktu spotkania od startu osoby A [km], zaokrąglona do 0,1 */
  fromAKm: number;
  /** odległość od startu osoby B [km], zaokrąglona do 0,1 (fromAKm + fromBKm = dystans, z dokładnością do 0,1) */
  fromBKm: number;
  /** po ilu sekundach od jednoczesnego startu biegacze się mijają (zaokrąglone) */
  meetAfterSeconds: number;
}

/** Punkt spotkania: A i B startują jednocześnie z dwóch końców trasy o długości `distanceKm` i biegną ku sobie.
 *  Szybszy przebiega dłuższy odcinek. null dla tempa ≤ 0 lub dystansu ≤ 0. */
export function meetingPoint(paceA: number, paceB: number, distanceKm: number): MeetingPointResult | null {
  if (!validPace(paceA) || !validPace(paceB) || !validDistance(distanceKm)) return null;
  // prędkości ∝ 1/tempo: odcinek A = D · (1/pA) / (1/pA + 1/pB) = D · pB / (pA + pB)
  const fromA = (distanceKm * paceB) / (paceA + paceB);
  const meetAfter = (distanceKm * paceA * paceB) / (paceA + paceB);
  const fromAKm = round1(fromA);
  return {
    fromAKm,
    fromBKm: round1(distanceKm - fromAKm),
    meetAfterSeconds: Math.round(meetAfter),
  };
}
