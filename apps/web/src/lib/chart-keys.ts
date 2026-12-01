/**
 * Wybór punktu na wykresie klawiaturą (TrendChart, ActivityChart).
 * Zwraca nowy indeks, `null` (Esc — schowaj odczyt) albo `undefined` (klawisz nieobsługiwany).
 * `current` = null, gdy odczyt jeszcze nie jest pokazany: strzałka w prawo zaczyna od początku,
 * w lewo od końca.
 */
export function nextChartIndex(key: string, current: number | null, length: number, step = 1): number | null | undefined {
  if (length <= 0) return undefined;
  const last = length - 1;
  const small = Math.max(1, Math.round(step));
  const big = Math.max(small, Math.round(length / 10));
  const clamp = (i: number) => Math.min(last, Math.max(0, i));
  switch (key) {
    case "ArrowRight":
      return clamp((current ?? -small) + small);
    case "ArrowLeft":
      return clamp((current ?? length - 1 + small) - small);
    case "PageDown":
      return clamp((current ?? -big) + big);
    case "PageUp":
      return clamp((current ?? length - 1 + big) - big);
    case "Home":
      return 0;
    case "End":
      return last;
    case "Escape":
      return null;
    default:
      return undefined;
  }
}
