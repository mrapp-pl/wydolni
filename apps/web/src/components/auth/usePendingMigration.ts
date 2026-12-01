"use client";

import { useEffect, useState } from "react";
import { pendingMigration, type PendingMigration } from "@wydolni/data/migrate";
import { activeBackend } from "@wydolni/data/remote";
import { onConsentsChanged } from "@/components/legal/useConsents";
import { getStore } from "@/lib/data";

/**
 * Dane z urządzenia czekające na przeniesienie na konto zalogowanego `userId` (null bez logowania).
 * Przelicza się po każdej zmianie zgód: wycofanie albo wyrażenie zgody zmienia, co wolno przenieść.
 * `ready = false`, dopóki trwa pierwsze liczenie (przed nim wołający nic nie pokazuje).
 */
export function usePendingMigration(userId: string | null) {
  const [pending, setPending] = useState<PendingMigration | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => onConsentsChanged(() => setTick((n) => n + 1)), []);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    activeBackend(getStore())
      .then((backend) => (backend ? pendingMigration(getStore(), backend) : null))
      .then((found) => {
        if (alive) setPending(found);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId, tick]);

  return { pending: userId ? pending : null, clear: () => setPending(null) };
}
