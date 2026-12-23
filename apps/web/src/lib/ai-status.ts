"use client";

import { useSyncExternalStore } from "react";
import type { AiStatus } from "@wydolni/assistant/protocol";

// Stan asystenta AI z serwera (/api/ai/status): czy pokazywać go w menu (tylko właściciel), czy działa i ile
// z limitu wydano. W localStorage trzymamy wyłącznie podpowiedź „pokazuj w menu”, żeby pozycje nie mrugały po
// odświeżeniu (jak tryb aplikacji w user-type.ts). O dostępie i tak decyduje serwer przy każdym żądaniu.

const HINT_KEY = "wydolni:aiVisible";

// Every panel page reads this state, so the protocol module (it brings the whole schema library) is loaded only when the
// server says the assistant is visible. Anything else counts as hidden.
const AI_STATUS_HIDDEN: AiStatus = { visible: false, enabled: false, missing: null, model: null, budget: null };

async function parseStatus(json: unknown): Promise<AiStatus> {
  if ((json as { visible?: unknown } | null)?.visible !== true) return AI_STATUS_HIDDEN;
  const { aiStatusSchema } = await import("@wydolni/assistant/protocol");
  return aiStatusSchema.parse(json);
}

export interface AiStatusState {
  status: AiStatus;
  /** false = stan z podpowiedzi w urządzeniu albo jeszcze nieznany; true = odpowiedź serwera. */
  confirmed: boolean;
}

const UNKNOWN: AiStatusState = { status: AI_STATUS_HIDDEN, confirmed: false };

let current: AiStatusState | null = null;
let loading = false;
const listeners = new Set<() => void>();

function readHint(): AiStatusState {
  try {
    return window.localStorage.getItem(HINT_KEY) === "1" ? { status: { ...AI_STATUS_HIDDEN, visible: true }, confirmed: false } : UNKNOWN;
  } catch {
    return UNKNOWN;
  }
}

function publish(status: AiStatus) {
  current = { status, confirmed: true };
  try {
    if (status.visible) window.localStorage.setItem(HINT_KEY, "1");
    else window.localStorage.removeItem(HINT_KEY);
  } catch {
    // tryb prywatny — podpowiedź nie jest konieczna
  }
  for (const listener of listeners) listener();
}

/** Pobiera stan z serwera (po starcie i po zmianie konta). */
export function refreshAiStatus(): void {
  if (typeof window === "undefined" || loading) return;
  loading = true;
  fetch("/api/ai/status", { cache: "no-store", credentials: "same-origin" })
    .then((response) => {
      if (!response.ok) throw new Error("status unavailable");
      return response.json() as Promise<unknown>;
    })
    .then(async (json) => publish(await parseStatus(json)))
    // Brak sieci albo chwilowy błąd serwera: zostaje to, co było (albo „ukryte”), ale ekran przestaje czekać.
    // Widoczność zmienia wyłącznie poprawna odpowiedź serwera.
    .catch(() => publish(current?.status ?? AI_STATUS_HIDDEN))
    .finally(() => {
      loading = false;
    });
}

/** Budżet z ostatniej odpowiedzi asystenta — bez dodatkowego żądania. */
export function setAiBudget(budget: NonNullable<AiStatus["budget"]>): void {
  if (current?.confirmed && current.status.enabled) publish({ ...current.status, budget });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (current === null) {
    current = readHint();
    refreshAiStatus();
  }
  return () => {
    listeners.delete(listener);
  };
}

const snapshot = () => current ?? UNKNOWN;
const serverSnapshot = () => UNKNOWN;

/** Stan asystenta; do pierwszej odpowiedzi serwera `confirmed` = false (menu korzysta wtedy z podpowiedzi). */
export function useAiStatus(): AiStatusState {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
