// Adres „podglądu” udostępnionego wyniku kalkulatora: /w/<kalkulator>?<stan>. Strona kalkulatora zostaje statyczna
// (bez searchParams), a komunikatory dostają og:image z istniejącej trasy `karta` tylko dla kalkulatorów, które ją mają.
// Do adresu trafiają wyłącznie pola z listy kalkulatora (decode → encode), więc obce parametry znikają.
// Import: `@wydolni/core/share-preview`. Bez zależności od UI i serwera.

import { decodeCalcState, encodeCalcState, type CalcStateId } from "./calc-state";

/** Kalkulatory z kartą PNG: segment adresu /kalkulatory/<slug> → identyfikator stanu. */
export const SHARE_PREVIEW_CALCS: Readonly<Record<string, CalcStateId>> = {
  "tempo-czas-dystans": "pace",
  "prognoza-wyniku": "predict",
  "prognoza-maratonu": "marathon",
  "tempa-treningowe": "trainingPaces",
  "cel-roczny": "annualGoal",
  "ile-do-zyciowki": "pbGap",
};

export interface SharePreviewTarget {
  /** Strona kalkulatora, na którą trafia człowiek: /kalkulatory/<slug>?<stan>. */
  calcPath: string;
  /** Obraz do og:image: /kalkulatory/<slug>/karta?<stan>; null, gdy w adresie nie ma żadnego pola stanu. */
  cardPath: string | null;
}

/** Podgląd dla `slug` i parametrów adresu; null, gdy kalkulator nie ma karty (nieznany slug → 404). */
export function sharePreviewTarget(
  slug: string,
  query: string | URLSearchParams | Readonly<Record<string, string | string[] | undefined>> | null | undefined,
): SharePreviewTarget | null {
  if (!Object.hasOwn(SHARE_PREVIEW_CALCS, slug)) return null;
  const id = SHARE_PREVIEW_CALCS[slug]!;
  const { state, accepted } = decodeCalcState(id, query);
  const encoded = accepted > 0 ? encodeCalcState(id, state) : "";
  const base = `/kalkulatory/${slug}`;
  return {
    calcPath: encoded ? `${base}?${encoded}` : base,
    cardPath: encoded ? `${base}/karta?${encoded}` : null,
  };
}

/** Link do wysłania znajomym: /w/<slug>?<stan> dla kalkulatorów z kartą, inaczej null (zostaje zwykły link). */
export function sharePreviewPath(
  slug: string,
  state: Readonly<Record<string, string | undefined>>,
): string | null {
  if (!Object.hasOwn(SHARE_PREVIEW_CALCS, slug)) return null;
  const query = encodeCalcState(SHARE_PREVIEW_CALCS[slug]!, state);
  return query ? `/w/${slug}?${query}` : null;
}
