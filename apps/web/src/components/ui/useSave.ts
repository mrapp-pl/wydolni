"use client";

import { useCallback, useRef, useState } from "react";

/** Wykonuje zapis i zamienia wyjątek na `false` (bez wycieku szczegółów do UI). */
export async function attemptSave(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action();
    return true;
  } catch {
    return false;
  }
}

/**
 * Wzorzec „zapisz → trwa → ok / błąd”: blokuje podwójne wywołanie, łapie wyjątek
 * i zostawia flagę `error` do pokazania komunikatu (`common.saveError`).
 * Zwraca `true`, gdy zapis się udał.
 */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const running = useRef(false);

  const run = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError(false);
    const ok = await attemptSave(action);
    setError(!ok);
    running.current = false;
    setBusy(false);
    return ok;
  }, []);

  return { busy, error, run };
}
