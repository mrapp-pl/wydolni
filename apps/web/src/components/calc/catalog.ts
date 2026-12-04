// Pomocnicze dla stron katalogu (serwer i klient). Dane i tempa wyłącznie z @wydolni/core.

import type { UnitCategory } from "@wydolni/core/catalog";

export const CATEGORY_ORDER: readonly UnitCategory[] = ["E", "P", "V", "S", "K", "D", "G"];

/** Adres strony jednostki: kod małymi literami (/katalog/p3). */
export const unitPath = (code: string) => `/katalog/${code.toLowerCase()}`;

/** "Start here" on /katalog: one representative, widely used unit per training category (E, P, V, S, K). */
export const FEATURED_UNIT_CODES: readonly string[] = ["E1", "P1", "V1", "S1", "K1"];
