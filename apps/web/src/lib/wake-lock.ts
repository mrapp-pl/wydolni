"use client";

import { useEffect, useState } from "react";

interface SentinelLike {
  release(): Promise<void>;
}
export interface WakeLockApi {
  request(type: "screen"): Promise<SentinelLike>;
}
export interface VisibilityTarget {
  visibilityState: string;
  addEventListener(type: "visibilitychange", fn: () => void): void;
  removeEventListener(type: "visibilitychange", fn: () => void): void;
}

/**
 * Trzyma blokadę wygaszania ekranu: pobiera ją od razu, a po powrocie do karty pobiera ponownie
 * (przeglądarka sama zwalnia blokadę, gdy karta znika). `stop()` zwalnia blokadę i odłącza nasłuch.
 * `onUnavailable` woła się, gdy API brak lub żądanie odrzucono.
 */
export function holdWakeLock(api: WakeLockApi | undefined, doc: VisibilityTarget, onUnavailable: () => void): () => void {
  if (!api) {
    onUnavailable();
    return () => undefined;
  }
  let sentinel: SentinelLike | null = null;
  let stopped = false;
  let pending = false;

  const acquire = async () => {
    if (stopped || pending || sentinel) return;
    pending = true;
    try {
      const s = await api.request("screen");
      if (stopped) void s.release().catch(() => undefined);
      else sentinel = s;
    } catch {
      onUnavailable();
    } finally {
      pending = false;
    }
  };
  const onVisibility = () => {
    if (doc.visibilityState === "visible") {
      // Po ukryciu karty blokada przepadła; stary uchwyt jest już martwy.
      sentinel = null;
      void acquire();
    }
  };
  doc.addEventListener("visibilitychange", onVisibility);
  void acquire();

  return () => {
    stopped = true;
    doc.removeEventListener("visibilitychange", onVisibility);
    const s = sentinel;
    sentinel = null;
    void s?.release().catch(() => undefined);
  };
}

/** Blokada ekranu na czas działania stopera. Zwraca `true`, gdy przeglądarka jej nie daje (do krótkiej notatki w UI). */
export function useWakeLock(active: boolean): boolean {
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    if (!active) return;
    return holdWakeLock((navigator as Navigator & { wakeLock?: WakeLockApi }).wakeLock, document, () => setUnavailable(true));
  }, [active]);
  return unavailable;
}
