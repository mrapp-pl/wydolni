"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { cachedHints, type OfflineHint } from "@/lib/offline-hints";

async function inCache(href: string): Promise<boolean> {
  if (typeof caches === "undefined") throw new Error("no Cache API");
  return Boolean(await caches.match(href, { ignoreSearch: true }));
}

/** Skróty na stronie /offline. Bez JS i bez Cache API widać wszystkie; po sprawdzeniu — tylko te z kopią w pamięci telefonu. */
export function OfflineHints({ hints }: { hints: readonly OfflineHint[] }) {
  const [shown, setShown] = useState<readonly OfflineHint[]>(hints);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let alive = true;
    void cachedHints(hints, inCache).then((list) => {
      if (!alive) return;
      setShown(list);
      setChecked(true);
    });
    return () => {
      alive = false;
    };
  }, [hints]);

  if (checked && shown.length === 0) return <p className="text-md text-muted">{t("pwa.offlineHintsNone")}</p>;
  return (
    <>
      <p className="text-md text-muted">{t("pwa.offlineHintsLead")}</p>
      <ul className="flex flex-col">
        {shown.map((h) => (
          <li key={h.href}>
            <Link href={h.href} className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline">
              {h.label}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
