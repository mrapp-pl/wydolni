// Missed strength sessions the user chose not to move ("Nie teraz") — kept only in this browser.
// Keyed by session id and the original date, so a session missed again later is proposed again.
import { z } from "zod";

// `wydolni:` prefix: "Usuń wszystkie dane" removes it (account.ts wipes that prefix).
const KEY = "wydolni:strengthMissedDismissed";
const MAX = 50;
const Stored = z.array(z.string()).catch([]);

export const dismissKey = (sessionId: string, fromDate: string) => `${sessionId}:${fromDate}`;

export function readMissedDismissed(): string[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? Stored.parse(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function dismissMissed(key: string): void {
  try {
    const next = [...readMissedDismissed().filter((k) => k !== key), key].slice(-MAX);
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode or full storage: the proposal simply shows again next time.
  }
}
