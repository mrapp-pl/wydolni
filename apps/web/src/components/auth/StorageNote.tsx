"use client";

import { useStorageNote } from "@/lib/account";

/** Stopka „gdzie zapisują się dane”: na koncie po zalogowaniu, w przeglądarce bez konta. */
export function StorageNote({ className }: { className?: string }) {
  const text = useStorageNote();
  return text ? <p className={className}>{text}</p> : null;
}
