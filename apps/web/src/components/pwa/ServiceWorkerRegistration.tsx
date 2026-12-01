"use client";

// Osobny plik: rejestracja jest w układzie głównym (każda strona), więc nie może ciągnąć słownika tłumaczeń.
import { useEffect } from "react";
import { isEmbedPath } from "@/lib/embed";
import { staticAssetUrls } from "@/lib/sw-precache";

/**
 * Rejestruje /sw.js (tylko build produkcyjny — w `next dev` service worker przeszkadzałby w odświeżaniu).
 * Po rejestracji podaje service workerowi pliki bieżącej strony: przy pierwszej wizycie ładowały się, zanim przejął
 * kontrolę, więc bez tego po instalacji offline brakowałoby skryptów i stylów.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    // Widżet w cudzej ramce niczego nie instaluje ani nie zapisuje.
    if (isEmbedPath(window.location.pathname) || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const names = performance.getEntriesByType("resource").map((e) => e.name);
        registration.active?.postMessage({
          type: "precache-visit",
          urls: staticAssetUrls(names, window.location.origin),
          page: window.location.href,
        });
      })
      .catch(() => undefined);
  }, []);
  return null;
}
