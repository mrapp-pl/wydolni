import { round1 } from "./round";
// „Co założyć na bieg”: odczuwalna temperatura (wiatr) → temperatura do ubioru → warstwy.
//
// Zasady (źródło w docs/research/ubior-na-bieg.md):
// - Odczuwalna temperatura: indeks wiatrochłonny wg Environment Canada / US NWS (2001):
//   WCI = 13,12 + 0,6215·T − 11,37·v^0,16 + 0,3965·T·v^0,16 (T w °C, v w km/h), stosowany dla
//   T ≤ 10 °C i v ≥ 5 km/h; poza tym odczuwalna = rzeczywista.
// - „Ubierz się tak, jakby było o ok. 10 °C cieplej” — podczas biegu ciało produkuje ciepło,
//   więc ubiór dobieramy do temperatury odczuwalnej + 10 °C (zasada popularna wśród trenerów).
// - Deszcz nie zmienia progów, dodaje lekką kurtkę przeciwdeszczową i czapkę z daszkiem.
// Tylko ubiór: moduł nie ostrzega o upale ani zdrowiu.

export type OutfitRain = "none" | "light" | "heavy";

export interface OutfitInput {
  tempC: number;
  windKmh: number;
  rain: OutfitRain;
}

export interface Outfit {
  /** temperatura odczuwalna z wiatrem [°C], zaokrąglona do 0,1 */
  feelsLikeC: number;
  /** temperatura, do której dobieramy ubiór (odczuwalna + 10 °C) */
  dressForC: number;
  top: string[];
  bottom: string[];
  head: string[];
  hands: string[];
}

/** Dopuszczalny zakres wejścia; poza nim `outfitFor` zwraca null. */
export const OUTFIT_RANGE = { tempC: { min: -40, max: 45 }, windKmh: { min: 0, max: 120 } } as const;

export const OUTFIT_DRESS_OFFSET_C = 10;


/** Odczuwalna temperatura z wiatrem (indeks wiatrochłonny); bez wiatru lub w cieple = temperatura. */
export function windChillC(tempC: number, windKmh: number): number {
  if (tempC > 10 || windKmh < 5) return tempC;
  const v = windKmh ** 0.16;
  return 13.12 + 0.6215 * tempC - 11.37 * v + 0.3965 * tempC * v;
}

export function outfitFor(input: OutfitInput): Outfit | null {
  const { tempC, windKmh, rain } = input;
  if (!Number.isFinite(tempC) || !Number.isFinite(windKmh)) return null;
  if (tempC < OUTFIT_RANGE.tempC.min || tempC > OUTFIT_RANGE.tempC.max) return null;
  if (windKmh < OUTFIT_RANGE.windKmh.min || windKmh > OUTFIT_RANGE.windKmh.max) return null;

  const feelsLikeC = round1(windChillC(tempC, windKmh));
  const dressForC = round1(feelsLikeC + OUTFIT_DRESS_OFFSET_C);

  let top: string[];
  let bottom: string[];
  let head: string[];
  let hands: string[];

  if (dressForC < -5) {
    top = ["termoaktywna koszulka z długim rękawem", "ciepła warstwa środkowa", "kurtka wiatroszczelna"];
    bottom = ["długie getry", "getry lub spodnie wiatroszczelne na wierzch"];
    head = ["ciepła czapka", "komin lub buff na szyję i twarz"];
    hands = ["grube rękawiczki lub łapawice"];
  } else if (dressForC < 0) {
    top = ["termoaktywna koszulka z długim rękawem", "lekka kurtka wiatroszczelna"];
    bottom = ["długie getry"];
    head = ["czapka", "buff na szyję"];
    hands = ["rękawiczki"];
  } else if (dressForC < 5) {
    top = ["koszulka z długim rękawem", "lekka kamizelka lub cienka kurtka"];
    bottom = ["długie getry"];
    head = ["opaska na uszy lub cienka czapka"];
    hands = ["cienkie rękawiczki"];
  } else if (dressForC < 10) {
    top = ["koszulka z długim rękawem"];
    bottom = ["długie getry lub spodenki 3/4"];
    head = ["opaska na uszy (opcjonalnie)"];
    hands = ["cienkie rękawiczki (opcjonalnie)"];
  } else if (dressForC < 15) {
    top = ["koszulka z krótkim rękawem"];
    bottom = ["spodenki lub spodenki 3/4"];
    head = [];
    hands = [];
  } else {
    top = ["lekka koszulka z krótkim rękawem lub top"];
    bottom = ["krótkie spodenki"];
    head = ["czapka z daszkiem (opcjonalnie)"];
    hands = [];
  }

  if (rain !== "none") {
    top = [...top, rain === "heavy" ? "kurtka przeciwdeszczowa" : "lekka kurtka przeciwdeszczowa"];
    head = [...head, "czapka z daszkiem, żeby woda nie zalewała oczu"];
  }

  return { feelsLikeC, dressForC, top, bottom, head, hands };
}
