// Korekta tempa na wiatr (#1256): orientacyjne tempo, które kosztuje tyle samo wysiłku co plan w bezwietrzny dzień.
//
// Model (fizyczny, uproszczony): moc metaboliczna biegu = koszt biegu w ciszy + dodatkowy opór powietrza.
//   P(v) = C·v + (2·ρ·CdA)·(vr·|vr| − v²)·v,   vr = v + składowa czołowa wiatru,
// gdzie C = 4,184 kJ/(kg·km) · masa [koszt ≈ 1 kcal/kg/km], ρ = 1,2 kg/m³, CdA = 0,24 m² (sylwetka biegacza,
// Pugh 1971), sprawność mięśni 0,25 (stąd 2 = 0,5/0,25). Tempo po korekcie to v′ spełniające P(v′) = P_cisza(v).
// Wiatr w plecy liczymy z połową składowej (pomaga mniej, niż wiatr w twarz przeszkadza: sylwetka nie jest płaską
// płytą, a prędkość względna powietrza nie spada poniżej zera). Założenia stałe: masa 70 kg, wiatr równy na całej trasie. To szacunek, nie pomiar — nie uwzględnia osłon terenu,
// porywów ani zmiany kierunku. Moduł liczy wyłącznie tempo; nic nie mówi o zdrowiu ani bezpieczeństwie.

import { round1 } from "./round";
import { formatPace } from "./time";

/** Dopuszczalny zakres wejścia; poza nim `windPaceAdjust` zwraca null. */
export const WIND_RANGE = { speedMs: { min: 0, max: 20 }, angleDeg: { min: 0, max: 360 } } as const;

const AIR_DENSITY = 1.2; // kg/m³
const CDA = 0.24; // m²
const MASS_KG = 70;
const COST_J_PER_M = 4184 * MASS_KG / 1000; // 1 kcal/kg/km → J/m
const AIR_FACTOR = 2 * AIR_DENSITY * CDA; // 0,5·ρ·CdA / sprawność 0,25
const TAILWIND_FACTOR = 0.5;

export interface WindPaceResult {
  /** składowa wiatru wzdłuż trasy [m/s]: dodatnia = w twarz, ujemna = w plecy; zaokrąglona do 0,1 */
  headwindMs: number;
  /** zmiana tempa w % względem planu (+ = wolniej, − = szybciej); zaokrąglona do 0,1 */
  changePct: number;
  /** tempo po korekcie [s/km] (niezaokrąglone; wyświetlaj przez formatPace) */
  adjustedPaceSPerKm: number;
}

/** Moc metaboliczna [W] przy prędkości v [m/s] i składowej czołowej wiatru w [m/s]. */
function power(v: number, w: number): number {
  const vr = v + w;
  return COST_J_PER_M * v + AIR_FACTOR * (vr * Math.abs(vr) - v * v) * v;
}

/** Orientacyjne tempo z wiatrem: plan `paceSPerKm` (s/km), prędkość wiatru `windMs` (0–20 m/s) i kąt `angleDeg`
 *  (0° = wiatr dokładnie w twarz, 90° = boczny, 180° = w plecy; 0–360). null dla tempa ≤ 0 albo wejścia poza zakresem
 *  lub NaN. Wiatr w twarz nigdy nie przyspiesza tempa, wiatr w plecy nigdy go nie spowalnia. */
export function windPaceAdjust(paceSPerKm: number, windMs: number, angleDeg: number): WindPaceResult | null {
  if (!Number.isFinite(paceSPerKm) || paceSPerKm <= 0) return null;
  if (!Number.isFinite(windMs) || windMs < WIND_RANGE.speedMs.min || windMs > WIND_RANGE.speedMs.max) return null;
  if (!Number.isFinite(angleDeg) || angleDeg < WIND_RANGE.angleDeg.min || angleDeg > WIND_RANGE.angleDeg.max) return null;

  const head = windMs * Math.cos((angleDeg * Math.PI) / 180);
  const effectiveHead = head < 0 ? head * TAILWIND_FACTOR : head;
  const headRounded = round1(head);
  const v0 = 1000 / paceSPerKm;
  const target = power(v0, 0);

  // P(v, w) rośnie z v dla v > 0 (przy wietrze w plecy nie spada poniżej zera w rozsądnym zakresie), więc bisekcja.
  let lo = 0.1;
  let hi = v0 * 3;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (power(mid, effectiveHead) < target) lo = mid;
    else hi = mid;
  }
  const v1 = (lo + hi) / 2;
  const adjusted = 1000 / v1;
  const changePct = Math.round(((adjusted - paceSPerKm) / paceSPerKm) * 1000) / 10;
  return { headwindMs: headRounded === 0 ? 0 : headRounded, changePct: changePct === 0 ? 0 : changePct, adjustedPaceSPerKm: adjusted };
}

// --- Table for the wind guide (/poradniki/bieganie-pod-wiatr): planned pace x wind speed, head- and tailwind ---

/** Planned paces (s/km) shown in the guide table: 5:00 and 6:00 min/km. */
export const WIND_TABLE_PACES_S = [300, 360] as const;
/** Wind speeds (m/s) shown in the guide table. */
export const WIND_TABLE_SPEEDS_MS = [3, 5, 8] as const;

export interface WindTableRow {
  windMs: number;
  /** per planned pace, same order as WIND_TABLE_PACES_S: adjusted pace "m:ss" into a headwind and with a tailwind */
  cells: { plan: string; head: string; tail: string }[];
}

/** Rows for the guide table; every pace comes from `windPaceAdjust` (angle 0 deg = headwind, 180 deg = tailwind) and `formatPace`. */
export function windPaceTable(): WindTableRow[] {
  return WIND_TABLE_SPEEDS_MS.map((windMs) => ({
    windMs,
    cells: WIND_TABLE_PACES_S.map((pace) => {
      const head = windPaceAdjust(pace, windMs, 0);
      const tail = windPaceAdjust(pace, windMs, 180);
      return {
        plan: formatPace(pace),
        head: head ? formatPace(head.adjustedPaceSPerKm) : "--:--",
        tail: tail ? formatPace(tail.adjustedPaceSPerKm) : "--:--",
      };
    }),
  }));
}
