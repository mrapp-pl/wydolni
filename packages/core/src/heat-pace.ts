import { round1 } from "./round";
// Korekta tempa na upał i wilgotność (#85): orientacyjne spowolnienie z temperatury i wilgotności.
//
// Metoda (źródło w docs/research/korekta-tempa-upal.md): popularna reguła trenerska „temperatura + punkt rosy”.
// Obie wartości w °F sumujemy; poniżej 100 nie korygujemy, dalej spowolnienie rośnie z sumy (tabela HEAT_SLOWDOWN,
// interpolacja liniowa między punktami). Punkt rosy z temperatury i wilgotności wzorem Magnusa (a=17,62; b=243,12 °C).
// To szacunek dla zdrowego, zaaklimatyzowanego biegacza, nie pomiar ani porada zdrowotna: moduł liczy wyłącznie tempo
// i nie mówi nic o nawodnieniu ani bezpieczeństwie.

/** Dopuszczalny zakres wejścia; poza nim `heatPaceAdjust` zwraca null. */
export const HEAT_RANGE = { tempC: { min: 5, max: 35 }, humidityPct: { min: 1, max: 100 } } as const;

/** [suma temperatury i punktu rosy w °F, spowolnienie w %]; rosnąca w obu kolumnach. */
export const HEAT_SLOWDOWN: readonly (readonly [number, number])[] = [
  [100, 0],
  [110, 0.5],
  [120, 1],
  [130, 2],
  [140, 3],
  [150, 4.5],
  [160, 6],
  [170, 8],
  [180, 10],
  [190, 12],
];

export interface HeatPaceResult {
  /** punkt rosy [°C], zaokrąglony do 0,1 */
  dewPointC: number;
  /** suma temperatury i punktu rosy [°F] — wejście do tabeli */
  comfortSumF: number;
  /** spowolnienie w procentach, zaokrąglone do 0,1 */
  slowdownPct: number;
  /** tempo po korekcie [s/km] (niezaokrąglone; wyświetlaj przez formatPace) */
  adjustedPaceSPerKm: number;
}

/** Punkt rosy [°C] wzorem Magnusa; null poza zakresem (wilgotność 1–100 %). */
export function dewPointC(tempC: number, humidityPct: number): number | null {
  if (!Number.isFinite(tempC) || !Number.isFinite(humidityPct) || humidityPct < 1 || humidityPct > 100) return null;
  const a = 17.62;
  const b = 243.12;
  const gamma = Math.log(humidityPct / 100) + (a * tempC) / (b + tempC);
  return (b * gamma) / (a - gamma);
}

function slowdownForSum(sumF: number): number {
  const first = HEAT_SLOWDOWN[0]!;
  if (sumF <= first[0]) return 0;
  for (let i = 1; i < HEAT_SLOWDOWN.length; i++) {
    const [x1, y1] = HEAT_SLOWDOWN[i]!;
    if (sumF <= x1) {
      const [x0, y0] = HEAT_SLOWDOWN[i - 1]!;
      return y0 + ((sumF - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return HEAT_SLOWDOWN[HEAT_SLOWDOWN.length - 1]![1];
}

/** Orientacyjne tempo na upale: plan `paceSPerKm` (s/km) → tempo po korekcie. null dla tempa ≤ 0 albo wejścia poza
 *  `HEAT_RANGE` (5–35 °C, wilgotność 1–100 %). Większy upał lub wilgotność nigdy nie przyspieszają tempa. */
export function heatPaceAdjust(paceSPerKm: number, tempC: number, humidityPct: number): HeatPaceResult | null {
  if (!Number.isFinite(paceSPerKm) || paceSPerKm <= 0) return null;
  if (!Number.isFinite(tempC) || tempC < HEAT_RANGE.tempC.min || tempC > HEAT_RANGE.tempC.max) return null;
  const dew = dewPointC(tempC, humidityPct);
  if (dew === null) return null;
  const sumF = (tempC * 9) / 5 + 32 + (dew * 9) / 5 + 32;
  const slowdown = slowdownForSum(sumF);
  return {
    dewPointC: round1(dew),
    comfortSumF: Math.round(sumF),
    slowdownPct: round1(slowdown),
    adjustedPaceSPerKm: paceSPerKm * (1 + slowdown / 100),
  };
}
