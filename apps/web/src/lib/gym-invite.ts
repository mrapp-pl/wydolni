"use client";

import { useSyncExternalStore } from "react";
import { GYM_INVITE_DISMISS_KEY } from "@wydolni/core/gym-invite";

// "Nie teraz" on the gym card — kept only in this browser. One shared value, so every card on screen goes at once.

let memory = false; // for a browser without storage: at least until the page is reloaded
const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return memory || window.localStorage.getItem(GYM_INVITE_DISMISS_KEY) === "1";
  } catch {
    return memory;
  }
}

export function dismissGymInvite(): void {
  memory = true;
  try {
    window.localStorage.setItem(GYM_INVITE_DISMISS_KEY, "1");
  } catch {
    // private mode or full storage: the card returns after a reload
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** True on the server and during hydration, so the card never flashes for someone who said no. */
export function useGymInviteDismissed(): boolean {
  return useSyncExternalStore(subscribe, read, () => true);
}
