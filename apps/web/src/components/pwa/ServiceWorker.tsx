"use client";

import { useEffect, useState } from "react";
import { t } from "@wydolni/ui-tokens/i18n";

/** Czyści pamięć service workera (np. po wylogowaniu, żeby na wspólnym urządzeniu nie zostały kopie stron). */
export async function clearOfflineCache(): Promise<void> {
  try {
    navigator.serviceWorker?.controller?.postMessage("clear");
    if ("caches" in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  } catch {
    // brak dostępu do pamięci — nic do wyczyszczenia
  }
}

/** Pasek „Brak internetu” w panelu (zdarzenia online/offline przeglądarki). */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  if (!offline) return null;
  return (
    <p role="status" className="border-b border-warn bg-warn-soft px-4 py-2 text-sm text-ink">
      {t("pwa.offline")}
    </p>
  );
}
