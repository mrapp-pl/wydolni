"use client";

import dynamic from "next/dynamic";

/**
 * Baner zgody i Google Analytics jako osobne paczki doładowywane po hydracji (`ssr: false`).
 * Oba komponenty i tak nic nie renderują na serwerze (zgodę czytamy dopiero w przeglądarce), więc wygląd się nie
 * zmienia, a ich kod nie trafia do początkowego JS każdej strony — także widżetów `/embed/*`, gdzie GA nie działa.
 */
export const LazyCookieBanner = dynamic(() => import("@/components/legal/CookieBanner").then((m) => m.CookieBanner), {
  ssr: false,
});

export const LazyGoogleAnalytics = dynamic(() => import("./GoogleAnalytics").then((m) => m.GoogleAnalytics), {
  ssr: false,
});
